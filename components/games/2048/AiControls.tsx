import styles from "@/components/games/2048/AiControls.module.css";

export const DEPTHS = [2, 3, 4];

/** Hands the game over to the AI and sets how many own moves it looks ahead. */
export function AiControls({
  active,
  reachedGoal,
  depth,
  onToggle,
  onDepthChange,
}: {
  active: boolean;
  reachedGoal: boolean;
  depth: number;
  onToggle: () => void;
  onDepthChange: (depth: number) => void;
}) {
  return (
    <section className={styles.controls} aria-label="AI player">
      <button
        type="button"
        aria-pressed={active}
        onClick={(event) => {
          event.currentTarget.blur(); // otherwise Enter would switch the AI instead of the game
          onToggle();
        }}
        className={styles.toggle}
      >
        {active ? "Stop the AI" : "Let the AI play"}
      </button>
      <div className={styles.depth}>
        <p id="ai-depth" className="theme-muted text-xs font-semibold">
          Plans ahead
        </p>
        <div className="theme-toggle inline-flex rounded-full p-1"
          role="group"
          aria-labelledby="ai-depth"
          title="How many of its own moves the AI thinks through before each move"
       >
          {DEPTHS.map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={depth === option}
              onClick={(event) => {
                event.currentTarget.blur();
                onDepthChange(option);
              }}
              className={`theme-toggle-option cursor-pointer rounded-full px-3 py-1 text-xs font-semibold ${
                depth === option ? "theme-toggle-option-active" : ""
              }`}
            >
              {option}
            </button>
          ))}
        </div>
      </div>
      <p className={`${styles.note} theme-subtle text-xs`}>
        {active
          ? `Plays until ${reachedGoal ? "the game is over" : "it reaches 2048"}. Make a move to take over.`
          : "The further it plans, the better it plays. Its points don’t count as your best score."}
      </p>
    </section>
  );
}
