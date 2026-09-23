import { LegalSection, PublicPage } from "@/components/public/PublicSite";

export default function DataDeletionPage(){return <PublicPage title="Request data deletion" intro="Patients and clinic users can ask for their information to be deleted. The request must be verified before records are changed.">
  <LegalSection title="If you are a patient"><p>Contact the clinic that collected your information. Give the clinic your name and WhatsApp number so it can find and verify your record. Do not send medical details by ordinary email.</p></LegalSection>
  <LegalSection title="If you manage a clinic"><p>Clinic administrators can record a deletion request from the Compliance page in the dashboard, select the correct contact and complete the request after identity checks are finished.</p></LegalSection>
  <LegalSection title="If you want to close a platform account"><p>Email <a className="font-semibold text-blue-600" href="mailto:user@example.com">user@example.com</a> from the address linked to your account. Include the clinic name and the account email.</p></LegalSection>
  <LegalSection title="What happens next"><p>The clinic or platform administrator will verify the request, check whether any information must be kept for legal or security reasons, and then delete or anonymise the eligible records. A record of the request may be retained for accountability.</p></LegalSection>
  <LegalSection title="WhatsApp and connected services"><p>Deleting information from Clinic AI does not automatically delete records held by Meta, Google or the clinic’s own systems. Requests relating to those services may need to be made separately.</p></LegalSection>
</PublicPage>}
