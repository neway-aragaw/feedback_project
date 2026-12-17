import { NavLink } from 'react-router-dom';

export default function Header() {
  return (
    <header className="header">
      <h1>Feedback Collector</h1>
      <p>We value your thoughts — let us know what you think.</p>
      <nav className="nav">
        <NavLink to="/" end>
          Give feedback
        </NavLink>
        <NavLink to="/view">View feedback</NavLink>
      </nav>
    </header>
  );
}
