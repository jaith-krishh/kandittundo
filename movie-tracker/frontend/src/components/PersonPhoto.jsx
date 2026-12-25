export default function PersonPhoto({ person, size }) {
  const box = { width: size, height: size, borderRadius: '50%', flexShrink: 0 };
  if (!person.photo) return (
    <span className="poster-empty" style={{ ...box, fontSize: size / 3, fontWeight: 700 }}>
      {person.name.split(/\s+/).map(w => w[0]).slice(0, 2).join('')}
    </span>
  );
  return <img src={person.photo} alt="" loading="lazy" style={{ ...box, objectFit: 'cover', objectPosition: 'center 20%', display: 'block' }} />;
}
