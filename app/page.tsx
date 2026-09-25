import Link from "next/link";

export default function HomePage() {
  return (
    <main className="landing">
      <section className="hero">
        <div className="brand-mark">AI</div>
        <p className="eyebrow">MULTI-TENANT AI MARKETING</p>
        <h1>Your AI SMM team, isolated for every business.</h1>
        <p className="lead">
          Connect a business with or without a website. Each workspace gets its
          own strategy, content, learning, social accounts, and automation.
        </p>

        <div className="hero-actions">
          <Link className="button primary" href="/register">
            Create workspace
          </Link>
          <Link className="button ghost" href="/login">
            Sign in
          </Link>
        </div>

        <div className="feature-grid">
          <article className="feature-card">
            <span>01</span>
            <h2>Isolated</h2>
            <p>Client credentials, learning, content, and publishing never mix.</p>
          </article>
          <article className="feature-card">
            <span>02</span>
            <h2>Flexible</h2>
            <p>Works for Tour Armenia, an Instagram-only flower shop, and future clients.</p>
          </article>
          <article className="feature-card">
            <span>03</span>
            <h2>Safe by default</h2>
            <p>Autopilot and publishing start disabled until each workspace is ready.</p>
          </article>
        </div>

        <div className="public-footer">
          <Link href="/privacy">Privacy Policy</Link>
          <Link href="/data-deletion">Data Deletion</Link>
        </div>
      </section>
    </main>
  );
}
