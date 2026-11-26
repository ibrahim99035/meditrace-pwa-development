import Link from 'next/link'
import { ArrowLeft, Search } from 'lucide-react'
export default function NotFound(){return <div className="not-found"><span className="not-found-icon"><Search size={24}/></span><div className="eyebrow"><span className="eyebrow-line"/>RECORD NOT FOUND</div><h1>This page isn&apos;t here.</h1><p>The record may have moved, or the link may be incorrect.</p><Link className="button button-primary" href="/patients"><ArrowLeft size={15}/> Back to patient list</Link></div>}
