// Circular monogram avatar, coloured by gender
export const initials = (name = '') =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('') || '?';

export default function Avatar({ name, gender = '', size = 'md' }) {
  return (
    <span className={`avatar ${gender || 'neutral'} ${size}`} aria-hidden="true">
      {initials(name)}
    </span>
  );
}
