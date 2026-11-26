import Link from 'next/link'
import { ArrowLeft, Printer } from 'lucide-react'
import { patients } from '@/lib/data/patients'
import { QrBatch } from '@/components/qr-tools'
export default async function PrintPage({searchParams}:{searchParams:Promise<{ids?:string}>}){const {ids}=await searchParams;const requested=ids?.split(',').filter(Boolean);const selected=requested?.length?patients.filter(p=>requested.includes(p.id)):patients;return <div className="print-page"><Link href="/patients" className="back-link no-print"><ArrowLeft size={15}/> Back to patients</Link><div className="print-heading no-print"><div><div className="eyebrow"><span className="eyebrow-line"/>PRINT CENTER</div><h1>QR label sheets</h1><p>Print scannable labels for quick, secure record access.</p></div><div className="print-size-note"><Printer size={15}/> Optimized for A4 &amp; US Letter</div></div><QrBatch patients={selected}/></div>}
