import { Hero } from "@/components/hero";
import { site } from "@/content/site";

const personJsonLd = {
  "@context": "https://schema.org",
  "@type": "Person",
  name: site.name,
  url: site.url,
  email: `mailto:${site.email}`,
  telephone: site.phone,
  jobTitle: site.role,
  address: { "@type": "PostalAddress", addressCountry: "MM" },
  sameAs: [site.github],
  alumniOf: {
    "@type": "CollegeOrUniversity",
    name: "University of Computer Studies, Dawei (UCSD)",
  },
  knowsAbout: [
    "Flutter",
    "Dart",
    "Mobile development",
    "On-device machine learning",
    "Full-stack engineering",
    "Burmese typography",
  ],
};

export default function Home() {
  return (
    <main id="main">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(personJsonLd) }}
      />
      <Hero />
    </main>
  );
}
