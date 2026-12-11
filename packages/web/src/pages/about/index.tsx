/**
 * About page (`/about`): the second page, which shows navigation and per-page
 * files working.
 */

export function AboutPage() {
  return (
    <section className="AboutPage" aria-label="About" data-testid="about-page">
      <h1>About</h1>
      <p>
        This page loads in its own file: the main bundle has only its route, not
        this component.
      </p>
    </section>
  );
}
