import '../../css/Footer.css'

function Footer() {
  const aar = new Date().getFullYear()

  return (
    <footer className="footer">
      <div className="footer-innhold">
        <p>
          © {aar} westby<span>.tech</span> · Tord Harald Westby
        </p>
        <a href="https://github.com/TordWestby" target="_blank" rel="noopener noreferrer">
          GitHub
        </a>
      </div>
    </footer>
  )
}

export default Footer
