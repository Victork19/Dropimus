export const Mark = ({ tone = 'dark' }: { tone?: 'dark' | 'light' }) => (
  <img className={`mark mark-${tone}`} src={tone === 'light' ? '/logo-white.svg' : '/logo-black.svg'} alt="" width="480" height="331" />
)
