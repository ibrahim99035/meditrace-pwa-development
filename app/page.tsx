import { Dashboard } from '@/components/dashboard'
import { patients } from '@/lib/data/patients'
export default function HomePage() { return <Dashboard patients={patients}/> }
