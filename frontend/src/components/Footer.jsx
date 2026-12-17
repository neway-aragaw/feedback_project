export default function Footer() {
  const version = import.meta.env.VITE_APP_VERSION || 'dev';
  return (
    <footer className="footer">
      <p>
        © {new Date().getFullYear()} Feedback Collector · version <code>{version}</code>
      </p>
    </footer>
  );
}
