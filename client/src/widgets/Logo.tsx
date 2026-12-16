import { Link } from 'react-router-dom';
import { Files } from 'lucide-react';
export const Logo = () => (
  <Link to="/" className="logo">
    <span>
      <Files size={24} />
    </span>
    CollabDocs
  </Link>
);
