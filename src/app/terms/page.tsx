import { LegalSection, PublicPage } from "@/components/public/PublicSite";

export default function TermsPage(){return <PublicPage title="Terms of use" intro="These terms apply to clinic staff and administrators who access the Clinic AI platform.">
  <p className="mb-8 text-sm text-slate-500">Last updated: 15 September 2026</p>
  <LegalSection title="Using the service"><p>You may use the platform only through an account created for your clinic. You are responsible for keeping login details private and for activity carried out through your account.</p></LegalSection>
  <LegalSection title="Clinic responsibilities"><p>The clinic is responsible for patient consent, message content, approved knowledge documents, appointment information, staff access and compliance with the laws and professional rules that apply to it.</p></LegalSection>
  <LegalSection title="Medical information"><p>The assistant provides administrative information from clinic-approved documents. It does not diagnose conditions, give medical advice or replace a healthcare professional. Urgent, sensitive or unsupported questions should be handled by clinic staff.</p></LegalSection>
  <LegalSection title="Acceptable use"><p>Do not use the platform to break the law, send messages without the required permission, upload harmful content, access another clinic’s data or interfere with the service.</p></LegalSection>
  <LegalSection title="External services"><p>WhatsApp, Google Cloud, Vertex AI and Google Calendar are provided by third parties under their own terms. Their availability, pricing and account approval processes are outside the platform’s control.</p></LegalSection>
  <LegalSection title="Availability and changes"><p>The service may be changed, maintained or temporarily unavailable. Clinics should keep appropriate procedures for urgent patient communication and business continuity.</p></LegalSection>
  <LegalSection title="Suspension"><p>Access may be suspended to protect the service, comply with law, address non-payment or stop misuse. The clinic remains responsible for exporting information it needs before an account is closed.</p></LegalSection>
  <LegalSection title="Contact"><p>Questions about these terms can be sent to <a className="font-semibold text-blue-600" href="mailto:user@example.com">user@example.com</a>.</p></LegalSection>
</PublicPage>}
