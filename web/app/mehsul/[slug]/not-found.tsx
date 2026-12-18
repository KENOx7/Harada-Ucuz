import Link from "next/link";

export default function NotFound() {
  return (
    <main className="wrap">
      <div className="empty">
        <h2>Məhsul tapılmadı</h2>
        <p className="muted">Bu link köhnə ola bilər.</p>
        <Link className="btn solid" href="/">Kataloqa qayıt</Link>
      </div>
    </main>
  );
}
