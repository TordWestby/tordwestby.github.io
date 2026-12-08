import Navbar from './Navbar.jsx'
import Footer from './Footer.jsx'

// Rammen rundt alle sider: navbar øverst, innholdet i midten
// og footeren alltid nederst (også når siden har lite innhold).
function Sideoppsett({ innlogget, rute, onUtlogget, children }) {
  return (
    <div className="sideoppsett">
      <Navbar innlogget={innlogget} rute={rute} onUtlogget={onUtlogget} />
      <div className="sideoppsett-innhold">{children}</div>
      <Footer />
    </div>
  )
}

export default Sideoppsett
