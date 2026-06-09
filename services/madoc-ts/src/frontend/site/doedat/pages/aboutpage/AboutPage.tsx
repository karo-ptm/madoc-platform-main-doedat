import React from 'react';
import { useTranslation } from 'react-i18next';
import { Navbar } from '../../components/navbar/Navbar'; 
import './aboutpage.css';

// We maken van section1Text een array van strings (alinea's)
const aboutContent: Record<string, { title: string; intro: string; section1Title: string; section1Text: string[] }> = {
  nl: {
    title: "Over DoeDat",
    intro: "DoeDat is het crowdsourcingplatform van Plantentuin Meise. Samen met honderden vrijwilligers digitaliseren en ontsluiten we historische wetenschappelijke collecties.",
    section1Title: "Onze Missie",
    section1Text: [
      "Plantentuin Meise werkt aan verschillende aspecten van de plantkunde. We doen aan fundamenteel onderzoek o.a. ecologie, taxonomie en evolutie, en zijn net zo actief in de meer toegepaste gebieden zoals conservatie en educatie, bescherming van planten en hun leefomgevingen, en het verbeteren en het verspreiden van kennis van planten van over de ganse wereld.",
      "Deze kennis wordt vervolgens gedeeld met het algemene publiek en wetenschappers. Grote en wereldwijd belangrijke plantencollecties, zowel levend als gedroogd, zijn in onze plantentuin te vinden evenals boeken en andere bibliografische bronnen die te maken hebben met planten. Ondanks dat deze altijd beschikbaar zijn geweest voor onderzoek, zijn we onze herbariumcollecties aan het digitaliseren om ze makkelijker toegankelijk te maken. Het doel van dit crowdsourcingsplatform is om ons te helpen met onze missie om onze collecties te documenteren en te digitaliseren en daarbij het publiek de kans te geven actief deel te nemen aan het proces, en bij te dragen tot het toegankelijker maken van data uit historische biologische collecties voor een bredere gemeenschap van zowel wetenschappers als andere burgers. Zo'n enorm werk is er één die we niet alleen kunnen doen en daarom biedt dit platform de mogelijkheid aan enthousiastelingen om ons te helpen bij onze taak, op een hopelijk plezierige en interessante manier."
    ]
  },
  en: {
    title: "About DoeDat",
    intro: "DoeDat is the crowdsourcing platform of Meise Botanic Garden. Together with hundreds of volunteers, we digitize and unlock historical scientific collections.",
    section1Title: "Our Mission",
    section1Text: [
      "Meise Botanic Garden works on several aspects of botany. We conduct fundamental research in fields such as ecology, taxonomy and evolution, and are equally active in more applied aspects such as conservation and education, protecting plants and their habitats, and improving and disseminating knowledge of the world's plants.",
      "This knowledge is then shared with the general public and other scientists. Large and globally important collections of plants, both living and dried, are held in our institution as are books and other bibliographical resources dealing with plants. While these have always been open for research, we have been digitizing our herbarium collections to make them more accessible. The purpose of this crowdsourcing platform is to help us in our mission to document and digitize our collections while giving the public the chance to take an active part in the process, contributing to the making data from historical biological collections more easily accessible for a broader community of scientists and other citizens alike. Such an enormous task is one we cannot do alone, and so this platform will allow enthusiasts to help us in our task, hopefully in an enjoyable and interesting fashion."
    ]
  },
  fr: {
    title: "À propos de DoeDat",
    intro: "DoeDat is de plateforme de crowdsourcing du Jardin botanique de Meise. Avec des centaines de bénévoles, nous numérisons et rendons accessibles des collections scientifiques historiques.",
    section1Title: "Notre Mission",
    section1Text: [
      "Le Jardin Botanique de Meise travaille sur plusieurs aspects de la botanique. Nous pratiquons la recherche fondamentale dans des domaines tels que l'écologie, la taxonomie et l'évolution, et nous sommes également actifs dans des aspects plus appliqués tels que la conservation et l'éducation, la protection des plantes et leurs habitats, et l'amélioration et la diffusion de la connaissance sur les plantes.",
      "Cette connaissance est ensuite partagée avec le grand public et d'autres scientifiques. D'importantes collections de plantes vivantes et séchées, de renomée mondiale, sont hébergées dans notre institution, tout comme des livres et d’autres ressources bibliographiques traitant des plantes. Bien que les herbiers aient toujours été ouverts à la recherche, nous numérisons nos collections pour les rendre encore plus accessibles. Le but de cette plateforme de science participative est de nous aider dans notre mission de documenter et numériser nos collections tout en donnant au public la possibilité de participer activement au processus, en contribuant à rendre plus facilement accessibles les données provenant de collections biologiques historiques pour une communauté plus large de scientifiques et d'autres citoyens. Nous ne pouvons pas accomplir seuls ce travail énorme de numérisation, et cette plateforme permettra aux citoyens de nous aider dans notre tâche, nous l’espérons, d'une manière agréable et intéressante."
    ]
  }
};

export const AboutPage: React.FC = () => {
  const { i18n } = useTranslation();
  
  const currentLang = i18n.language || 'nl';
  const content = aboutContent[currentLang] || aboutContent.nl;

  return (
    <div className="doedat-bootstrap-wrapper">
      <Navbar />
      
      <div className="doedat-main-wrapper doedat-page-content">
        <div className="doedat-container">
          
          <header className="page-header">
            <h1>{content.title}</h1>
            <p className="lead-text">{content.intro}</p>
          </header>

          <hr />

          <section className="content-section">
            <h2>{content.section1Title}</h2>
            {/* We loopen hier door de array heen en geven elke alinea een eigen <p> tag */}
            {content.section1Text.map((paragraph, index) => (
              <p key={index} className="body-text">{paragraph}</p>
            ))}
          </section>

        </div>
      </div>
    </div>
  );
};