"use client"
import { useUrlChoice } from "@/hooks/use-url-choice"
import { StudyLink } from "@/components/study-session/study-link"
import { ArrowRight } from "lucide-react"
import { lessons } from "@/lib/intro-lessons"
import Listen from "./listen"
import styles from "./learn.module.css"

const [first, ...others] = lessons.map((lesson) => lesson.slug)

export default function LevelPicker() {
  const [slug, setSlug] = useUrlChoice("level", [first, ...others])
  const selected = lessons.findIndex((lesson) => lesson.slug === slug)
  const lesson = lessons[selected]
  const [written, sound, meaning] = lesson.words[0]
  return (
    <section id="lessons" className={"wrap " + styles.picker}>
      <div className={styles.pickerTop}>
        <h2>Choose your level</h2>
        <div role="group" aria-label="Japanese level" className={styles.levels}>
          {lessons.map((c, i) => (
            <button
              key={c.slug}
              aria-pressed={selected === i}
              aria-label={c.name}
              onClick={() => setSlug(c.slug)}
            >
              {i > 1 ? "N" + c.level : c.name}
            </button>
          ))}
        </div>
      </div>
      <div aria-live="polite" className={styles.preview}>
        <div className={styles.sample}>
          <span className={styles.sampleLetter} lang="ja">
            {written}
          </span>
          <div>
            <span lang="ja">{sound}</span>
            <strong>{meaning}</strong>
          </div>
          <Listen key={lesson.slug} slug={lesson.slug} index={0} term={written} />
        </div>
        <div>
          <h3>{lesson.heading}</h3>
          <p>{lesson.summary}</p>
        </div>
        <StudyLink eager href={"/learn/" + lesson.slug} className="action quiet">
          Try {lesson.level ? lesson.name : "hiragana"}
          <ArrowRight />
        </StudyLink>
      </div>
    </section>
  )
}
