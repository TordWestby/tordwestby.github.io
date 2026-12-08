function ProfilTopp({ profil }) {
  const navn = profil.display_name || profil.username
  const initial = navn.trim().charAt(0).toUpperCase() || '?'
  const medlemSiden = profil.created_at
    ? new Date(profil.created_at).toLocaleDateString('nb-NO', { year: 'numeric', month: 'long' })
    : null

  return (
    <section className="profil-topp">
      <div className="profil-avatar" aria-hidden="true">
        {initial}
      </div>
      <div>
        <h1>{navn}</h1>
        <p className="profil-meta">
          @{profil.username}
          {medlemSiden && <> · Medlem siden {medlemSiden}</>}
        </p>
        {profil.bio && <p className="profil-bio">{profil.bio}</p>}
      </div>
    </section>
  )
}

export default ProfilTopp
