function Toppmeny({ onUtlogget }) {
  return (
    <header className="toppmeny">
      <span className="toppmeny-logo">westby<span>.tech</span></span>
      <button type="button" className="toppmeny-knapp" onClick={onUtlogget}>
        Logg ut
      </button>
    </header>
  )
}

export default Toppmeny
