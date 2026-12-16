import { useEffect, useState } from 'react'

export default function App() {
  const [status, setStatus] = useState('Checking the backend…')
  useEffect(() => {
    fetch('/api/health')
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then(() => setStatus('backend OK'))
      .catch(() => setStatus('The backend is not running'))
  }, [])
  return (
    <main>
      <h1>Accountable</h1>
      <p>{status}</p>
    </main>
  )
}
