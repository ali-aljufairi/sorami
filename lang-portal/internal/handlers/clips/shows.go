package clips

import (
	"errors"
	"log"
	"regexp"
	"strconv"

	"github.com/gofiber/fiber/v2"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

const maxShowsPerLink = 2000

var showIDShape = regexp.MustCompile(`^[a-f0-9]{32}$`)

type show struct {
	LinkID   int    `json:"link_id" gorm:"column:link_id"`
	ID       string `json:"id" gorm:"column:show_id"`
	Title    string `json:"title" gorm:"column:title"`
	Episodes int    `json:"episodes" gorm:"column:episodes"`
	Selected bool   `json:"selected" gorm:"column:selected"`
	Clips    int    `json:"clips" gorm:"->;-:migration"`
}

func (show) TableName() string { return "media_shows" }

func validShows(shows []show, linkID int) ([]show, error) {
	if len(shows) == 0 || len(shows) > maxShowsPerLink {
		return nil, errors.New("send between 1 and " + strconv.Itoa(maxShowsPerLink) + " shows")
	}
	seen := make(map[string]bool, len(shows))
	valid := make([]show, 0, len(shows))
	for _, s := range shows {
		title, err := text("title", s.Title, 200)
		if err != nil {
			return nil, err
		}
		if !showIDShape.MatchString(s.ID) || seen[s.ID] || s.Episodes < 1 || s.Episodes > 100_000 {
			return nil, errors.New("a show has an invalid id or episode count")
		}
		seen[s.ID] = true
		valid = append(valid, show{LinkID: linkID, ID: s.ID, Title: title, Episodes: s.Episodes})
	}
	return valid, nil
}

// SyncShows stores what a linked server offers and answers with the shows its
// learner chose. A show that already has clips starts out chosen.
func (h *Handler) SyncShows(c *fiber.Ctx) error {
	link, ok := c.Locals("media_link").(linkRef)
	if !ok || link.ID <= 0 {
		return fail(c, fiber.StatusUnauthorized, "Invalid link token")
	}
	var input struct {
		Shows []show `json:"shows"`
	}
	if err := c.BodyParser(&input); err != nil {
		return fail(c, fiber.StatusBadRequest, "Send the shows as JSON")
	}
	shows, err := validShows(input.Shows, link.ID)
	if err != nil {
		return fail(c, fiber.StatusBadRequest, err.Error())
	}
	selected := []string{}
	var cloud bool
	err = h.db.WithContext(c.UserContext()).Transaction(func(tx *gorm.DB) error {
		if err := tx.Raw("SELECT cloud_transcription FROM media_links WHERE id = ? FOR UPDATE", link.ID).Scan(&cloud).Error; err != nil {
			return err
		}
		var used []string
		if err := tx.Raw("SELECT DISTINCT series_title FROM media_clips WHERE link_id = ?", link.ID).Scan(&used).Error; err != nil {
			return err
		}
		hasClips := make(map[string]bool, len(used))
		for _, title := range used {
			hasClips[title] = true
		}
		ids := make([]string, len(shows))
		for i := range shows {
			ids[i] = shows[i].ID
			shows[i].Selected = hasClips[shows[i].Title]
		}
		err := tx.Clauses(clause.OnConflict{
			Columns: []clause.Column{{Name: "link_id"}, {Name: "show_id"}},
			DoUpdates: append(clause.AssignmentColumns([]string{"title", "episodes"}),
				clause.Assignments(map[string]any{"updated_at": gorm.Expr("CURRENT_TIMESTAMP")})...),
		}).CreateInBatches(shows, 500).Error
		if err != nil {
			return err
		}
		if err := tx.Exec("DELETE FROM media_shows WHERE link_id = ? AND show_id NOT IN ?", link.ID, ids).Error; err != nil {
			return err
		}
		return tx.Raw("SELECT show_id FROM media_shows WHERE link_id = ? AND selected ORDER BY show_id", link.ID).Scan(&selected).Error
	})
	if err != nil {
		log.Printf("show sync failed: %v", err)
		return fail(c, fiber.StatusInternalServerError, "Could not save the shows")
	}
	return c.JSON(fiber.Map{"selected": selected, "cloud": cloud})
}

// Shows lists what the learner's servers offer, with ready clips per show.
func (h *Handler) Shows(c *fiber.Ctx) error {
	userID := learner(c)
	if userID <= 0 {
		return fail(c, fiber.StatusUnauthorized, "User not authenticated")
	}
	shows := []show{}
	err := h.db.WithContext(c.UserContext()).Raw(`
        SELECT s.link_id, s.show_id, s.title, s.episodes, s.selected, COUNT(c.id) FILTER (WHERE NOT c.hidden AND (NOT c.transcribed OR c.reviewed_japanese IS NOT NULL)) AS clips
        FROM media_shows s
        JOIN media_links l ON l.id = s.link_id AND l.user_id = ?
        LEFT JOIN media_clips c ON c.link_id = s.link_id AND c.show_id = s.show_id
        GROUP BY s.link_id, s.show_id
        ORDER BY lower(s.title), s.link_id, s.show_id`, userID).Scan(&shows).Error
	if err != nil {
		return fail(c, fiber.StatusInternalServerError, "Failed to load your shows")
	}
	c.Set(fiber.HeaderCacheControl, "private, no-store")
	return c.JSON(fiber.Map{"shows": shows})
}

// ChooseShow shows or hides the clips of one show and tells the server whether
// to make more. It only reaches the learner's own servers.
func (h *Handler) ChooseShow(c *fiber.Ctx) error {
	userID := learner(c)
	if userID <= 0 {
		return fail(c, fiber.StatusUnauthorized, "User not authenticated")
	}
	linkID, err := strconv.ParseInt(c.Params("link"), 10, 32)
	var input struct {
		Selected *bool `json:"selected"`
	}
	if err != nil || !showIDShape.MatchString(c.Params("show")) || c.BodyParser(&input) != nil || input.Selected == nil {
		return fail(c, fiber.StatusBadRequest, "Unknown show")
	}
	result := h.db.WithContext(c.UserContext()).Exec(`
        UPDATE media_shows s SET selected = ? FROM media_links l
        WHERE l.id = s.link_id AND l.user_id = ? AND s.link_id = ? AND s.show_id = ?`,
		*input.Selected, userID, linkID, c.Params("show"))
	if result.Error != nil {
		return fail(c, fiber.StatusInternalServerError, "Could not change that show")
	}
	if result.RowsAffected == 0 {
		return fail(c, fiber.StatusNotFound, "Unknown show")
	}
	return c.JSON(fiber.Map{"selected": *input.Selected})
}

// HideClip keeps a clip with a wrong line out of the learner's quizzes. Later
// syncs leave it hidden.
func (h *Handler) HideClip(c *fiber.Ctx) error {
	userID := learner(c)
	if userID <= 0 {
		return fail(c, fiber.StatusUnauthorized, "User not authenticated")
	}
	id, err := strconv.ParseInt(c.Params("id"), 10, 32)
	if err != nil || id <= 0 {
		return fail(c, fiber.StatusNotFound, "Unknown clip")
	}
	result := h.db.WithContext(c.UserContext()).Exec(
		"UPDATE media_clips SET hidden = TRUE WHERE id = ? AND user_id = ?", id, userID)
	if result.Error != nil {
		return fail(c, fiber.StatusInternalServerError, "Could not hide that clip")
	}
	if result.RowsAffected == 0 {
		return fail(c, fiber.StatusNotFound, "Unknown clip")
	}
	return c.JSON(fiber.Map{"hidden": true})
}
