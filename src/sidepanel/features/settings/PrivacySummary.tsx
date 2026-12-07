export function PrivacySummary() {
  return (
    <section className="privacy" aria-labelledby="privacy-heading">
      <h2 id="privacy-heading">Your privacy</h2>
      <ul>
        <li>Scans run in your browser. Pages are never uploaded.</li>
        <li>On-device AI runs on your computer. Nothing is sent anywhere.</li>
        <li>In Claude mode, only the failing element is sent (its HTML and why it failed), with form values, emails, numbers and tokens removed.</li>
        <li>Your API key is stored on this device only and is sent only to api.anthropic.com.</li>
        <li>No analytics, no tracking, no servers.</li>
      </ul>
    </section>
  );
}
