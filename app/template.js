// A template re-mounts on every navigation, so each tab switch plays the entrance once.
export default function Template({ children }) {
  return <div className="page-in">{children}</div>;
}