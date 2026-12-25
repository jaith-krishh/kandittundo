const icon = (children) => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
);

const LINKS = [
  {
    label: 'Email', text: 'jaithkrishh@gmail.com', href: 'mailto:jaithkrishh@gmail.com',
    icon: icon(<><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" /><polyline points="22,6 12,13 2,6" /></>)
  },
  {
    label: 'Phone', text: '+91 8547710078', href: 'tel:+918547710078',
    icon: icon(<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />)
  },
  {
    label: 'LinkedIn', text: 'View Profile', href: 'https://www.linkedin.com/in/jaith-krishna-446a66325', external: true,
    icon: icon(<><path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z" /><rect x="2" y="9" width="4" height="12" /><circle cx="4" cy="4" r="2" /></>)
  }
];

export default function ContactLinks() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {LINKS.map(l => (
        <a key={l.label} href={l.href} className="contact-link" {...(l.external && { target: '_blank', rel: 'noopener noreferrer' })}>
          <span className="contact-icon">{l.icon}</span>
          <span>
            <span className="muted" style={{ display: 'block', fontSize: 13, marginBottom: 2 }}>{l.label}</span>
            <span style={{ fontSize: 15, fontWeight: 600 }}>{l.text}</span>
          </span>
        </a>
      ))}
    </div>
  );
}
