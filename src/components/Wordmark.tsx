import light from '../assets/icons/avatar-wordmark.png'
import dark from '../assets/icons/avatar-wordmark-dark.png'

/**
 * The Avatar wordmark. The theme is a data attribute rather than a media query,
 * so both inks are rendered and CSS shows the one that suits the theme.
 */
export default function Wordmark({ alt = '' }: { alt?: string }) {
  return (
    <span className="avatar-wordmark">
      <img className="avatar-wordmark-light" src={light} alt={alt} width="380" height="131" />
      <img className="avatar-wordmark-dark" src={dark} alt={alt} width="380" height="131" />
    </span>
  )
}
