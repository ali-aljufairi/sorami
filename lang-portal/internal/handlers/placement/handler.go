package placement

import (
	"errors"

	"github.com/gofiber/fiber/v2"
	"gorm.io/gorm"
)

type Handler struct {
	db *gorm.DB
}

func New(db *gorm.DB) *Handler {
	return &Handler{db: db}
}

func respond(c *fiber.Ctx, value any, err error) error {
	c.Set(fiber.HeaderCacheControl, "private, no-store")
	status, message := fiber.StatusInternalServerError, "Could not load your level test. Try again."
	switch {
	case err == nil:
		return c.JSON(value)
	case errors.Is(err, gorm.ErrRecordNotFound):
		status, message = fiber.StatusNotFound, "Level test not found"
	case errors.Is(err, errChoice):
		status, message = fiber.StatusBadRequest, "Choose one of the answers"
	case errors.Is(err, errNumber):
		status, message = fiber.StatusConflict, "Answer the current question first"
	case errors.Is(err, errNoQuestions):
		status, message = fiber.StatusServiceUnavailable, "The level test is unavailable right now. Try again later."
	}
	return c.Status(status).JSON(fiber.Map{"error": message})
}

func (h *Handler) owned(next func(*fiber.Ctx, *gorm.DB, int64) (any, error)) fiber.Handler {
	return func(c *fiber.Ctx) error {
		userID, _ := c.Locals("user_id").(int64)
		if userID <= 0 {
			return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{"error": "User not authenticated"})
		}
		value, err := next(c, h.db.WithContext(c.UserContext()), userID)
		return respond(c, value, err)
	}
}

func testID(c *fiber.Ctx) (int64, error) {
	id, err := c.ParamsInt("id")
	if err != nil || id <= 0 {
		return 0, gorm.ErrRecordNotFound
	}
	return int64(id), nil
}

func (h *Handler) Overview() fiber.Handler {
	return h.owned(func(_ *fiber.Ctx, db *gorm.DB, userID int64) (any, error) {
		return overview(db, userID)
	})
}

func (h *Handler) Start() fiber.Handler {
	return h.owned(func(_ *fiber.Ctx, db *gorm.DB, userID int64) (any, error) {
		return start(db, userID)
	})
}

func (h *Handler) Get() fiber.Handler {
	return h.owned(func(c *fiber.Ctx, db *gorm.DB, userID int64) (any, error) {
		id, err := testID(c)
		if err != nil {
			return nil, err
		}
		return read(db, userID, id)
	})
}

func (h *Handler) Answer() fiber.Handler {
	return h.owned(func(c *fiber.Ctx, db *gorm.DB, userID int64) (any, error) {
		id, err := testID(c)
		if err != nil {
			return nil, err
		}
		var input Submission
		if err := c.BodyParser(&input); err != nil {
			return nil, errChoice
		}
		return submit(db, userID, id, input)
	})
}
