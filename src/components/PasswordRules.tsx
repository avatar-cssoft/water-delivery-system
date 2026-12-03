import { getPasswordRules } from '../lib/validation/password'

type PasswordRulesProps = {
  password: string
}

function PasswordRules({ password }: PasswordRulesProps) {
  // Only show the rules once the user starts typing.
  if (!password) return null

  const rules = getPasswordRules(password)

  return (
    <ul aria-label="Password requirements" className="password-rules">
      {rules.map((rule) => (
        <li key={rule.id} className={rule.passed ? 'password-rule is-met' : 'password-rule'}>
          <span aria-hidden="true" className="password-rule-mark">{rule.passed ? '✓' : '○'}</span>{' '}
          {rule.label}
          <span className="sr-only">{rule.passed ? ' (met)' : ' (not met yet)'}</span>
        </li>
      ))}
    </ul>
  )
}

export default PasswordRules
