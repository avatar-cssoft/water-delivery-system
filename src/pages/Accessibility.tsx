import { Link } from 'react-router-dom'
import { useAccessibilityPreferences } from '../components/AccessibilityPreferencesContext'

export default function Accessibility() {
  const {
    theme,
    textSize,
    setTheme,
    setTextSize,
    resetPreferences,
  } = useAccessibilityPreferences()

  return (
    <section className="page page-narrow accessibility-page stack">
      <div>
        <h1>Accessibility</h1>
        <p>Make the pages easier to read.</p>
      </div>

      <fieldset>
        <legend>Choose a color theme</legend>
        <p>Pick the look that feels most comfortable to you.</p>
        <div className="choice-list">
          <label className="choice-card">
            <input
              type="radio"
              name="theme"
              value="light"
              checked={theme === 'light'}
              onChange={() => setTheme('light')}
            />
            <span>
              <strong>Light</strong>
              <small>Bright background with dark text</small>
            </span>
          </label>
          <label className="choice-card">
            <input
              type="radio"
              name="theme"
              value="dark"
              checked={theme === 'dark'}
              onChange={() => setTheme('dark')}
            />
            <span>
              <strong>Dark</strong>
              <small>Dark background with light text</small>
            </span>
          </label>
        </div>
      </fieldset>

      <fieldset>
        <legend>Choose text size</legend>
        <p>Larger text can be easier to read on any screen.</p>
        <div className="choice-list">
          <label className="choice-card">
            <input
              type="radio"
              name="text-size"
              value="standard"
              checked={textSize === 'standard'}
              onChange={() => setTextSize('standard')}
            />
            <span>
              <strong>Standard</strong>
              <small>Regular text size</small>
            </span>
          </label>
          <label className="choice-card">
            <input
              type="radio"
              name="text-size"
              value="large"
              checked={textSize === 'large'}
              onChange={() => setTextSize('large')}
            />
            <span>
              <strong>Large</strong>
              <small>About 12% larger</small>
            </span>
          </label>
          <label className="choice-card">
            <input
              type="radio"
              name="text-size"
              value="extra-large"
              checked={textSize === 'extra-large'}
              onChange={() => setTextSize('extra-large')}
            />
            <span>
              <strong>Extra large</strong>
              <small>About 25% larger</small>
            </span>
          </label>
        </div>
      </fieldset>

      <button
        type="button"
        className="btn btn-secondary"
        onClick={resetPreferences}
      >
        Reset to defaults
      </button>
      <div className="settings-list">
        <Link className="settings-action" to="/settings">
          Back to Settings
        </Link>
      </div>
    </section>
  )
}
