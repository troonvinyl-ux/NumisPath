import { Navigate } from 'react-router-dom';
// Legacy welcome bookmarks go to the collection-aware home, including new collectors.
export default function Welcome(){return <Navigate to="/app" replace/>;}
