export default function Card({ title, children, action }) {
  return (
    <section className="card">
      <header className="card-header">
        <h2>{title}</h2>
        {action}
      </header>
      <div className="card-body">{children}</div>
    </section>
  );
}
