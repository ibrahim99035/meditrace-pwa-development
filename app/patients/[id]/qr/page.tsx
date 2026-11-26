import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { patients } from '@/lib/data/patients'
import { PatientQr } from '@/components/qr-tools'
export function generateStaticParams(){return patients.map(patient=>({id:patient.id}))}
export default async function PatientQrPage({params}:{params:Promise<{id:string}>}){const {id}=await params;const patient=patients.find(p=>p.id===id);if(!patient)notFound();return <div className="qr-page"><Link href={`/patients/${id}`} className="back-link"><ArrowLeft size={15}/> Back to patient record</Link><div className="qr-page-heading"><div className="eyebrow"><span className="eyebrow-line"/>PATIENT IDENTIFICATION</div><h1>Patient QR code</h1><p>A secure, scannable link to this patient&apos;s record.</p></div><PatientQr patient={patient}/></div>}
