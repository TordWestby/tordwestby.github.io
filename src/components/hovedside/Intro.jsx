// Innholdet vises alltid som ren tekst (React escaper det automatisk).
function Intro({ innhold }) {
  const tittel = innhold?.tittel ?? 'Velkommen'
  const ingress = innhold?.ingress ?? ''
  const avsnitt = Array.isArray(innhold?.avsnitt) ? innhold.avsnitt : []

  return (
    <section className="intro">
      <h1>{tittel}</h1>
      {ingress && <p className="intro-ingress">{ingress}</p>}
      {avsnitt.map((tekst, i) => (
        <p key={i}>{String(tekst)}</p>
      ))}
    </section>
  )
}

export default Intro
