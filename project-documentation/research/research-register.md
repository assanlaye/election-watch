# Research register

Phase 1 documentation research for Election Watch. Entries are limited to sources that were opened or whose official bibliographic record was checked during this phase. No reference below should be cited in the report until the writing phase reconfirms the exact claim being used.

Discovery portals requested in the brief, namely Google Scholar, IEEE Xplore, and the ACM Digital Library, were treated as search locations. They are not themselves citable works.

## Architecture and documentation method

### R01. arc42 overview
- Author: Peter Hruschka and Gernot Starke
- Year: site states use since 2005; overview page accessed 2026
- URL: https://arc42.org/overview/
- Relevance: Architecture documentation structure
- Findings: arc42 organises architecture documentation into twelve sections: introduction and goals, constraints, context and scope, solution strategy, building block view, runtime view, deployment view, crosscutting concepts, architectural decisions, quality requirements, risks and technical debt, and glossary. The Election Watch report should map these concerns into the required academic chapters rather than replace the chapter structure with arc42 headings.

### R02. arc42 documentation rationale
- Author: Peter Hruschka and Gernot Starke
- Year: accessed 2026
- URL: https://arc42.org/documentation/
- Relevance: Why architecture documentation fails
- Findings: The page identifies four failure modes: missing or outdated documentation, chaotic documentation, excessive documentation, and painful formalities. It recommends documenting only what stakeholders need and keeping documentation close to the code. This supports a docs-as-code LaTeX report tied to repository evidence.

### R03. ISO/IEC/IEEE 42010:2022
- Author: ISO/IEC JTC 1/SC 7
- Year: 2022, published 7 November 2022
- URL: https://www.iso.org/standard/74393.html
- Relevance: Architecture description standard
- Findings: The public ISO page states that the standard specifies requirements for the structure and expression of an architecture description. It distinguishes the architecture of an entity from the description of that architecture. It does not prescribe a notation, process, or tool. The full 62-page standard was not purchased, so later chapters must not quote clauses that were not read.

### R04. C4 model
- Author: Simon Brown
- Year: site accessed 2026; related talk recorded 2019
- URL: https://c4model.com/
- Relevance: Diagram hierarchy
- Findings: C4 defines software systems, containers, components, and code, plus supporting context, container, component, dynamic, and deployment diagrams. Election Watch diagrams should use this hierarchy and must not invent containers that are absent from the repository.

### R05. Documenting software architecture
- Author: Simon Brown
- Year: PDF accessed 2026; the file does not show a separate publication year on the fetched page
- URL: https://static.codingthearchitecture.com/documenting-software-architecture.pdf
- Relevance: Scope and purpose of supplementary documentation
- Findings: The note says code does not tell the whole story, documentation should cover one software system, and it should remain readable. It also says working software does not mean omitting documentation. This supports a focused report rather than a marketing description.

### R06. Diataxis
- Author: Daniele Procida
- Year: site accessed 2026
- URL: https://diataxis.fr/
- Relevance: Separation of documentation types
- Findings: Diataxis separates tutorials, how-to guides, reference, and explanation. The academic report is primarily explanation and reference. User manuals belong in the appendices and should not be mixed into the analytical chapters.

### R07. Architectural Decision Records
- Author: ADR GitHub organisation
- Year: site accessed 2026; it cites Michael Nygard's 2011 post as the popularising source
- URL: https://adr.github.io/
- Relevance: Recording design decisions and trade-offs
- Findings: An ADR captures one architecturally significant decision, its rationale, and its consequences. Election Watch has no existing ADR log in the repository. Decision records in the appendix must be reconstructed only where code, comments, or audit reports show the decision and the trade-off.

## Requirements, security, and API standards

### R08. ISO/IEC/IEEE 29148:2018
- Author: ISO/IEC/IEEE
- Year: 2018, confirmed current in the 2024 review noted on the ISO page
- URL: https://www.iso.org/standard/72089.html
- Relevance: Requirements engineering
- Findings: The public abstract says the standard defines requirements processes and the content of requirements information items, including software requirements specifications. The full text was not purchased. Requirement identifiers and traceability in Chapter 3 can follow the standard's intent without claiming clause-level conformance.

### R09. OWASP Top 10
- Author: OWASP Foundation
- Year: current released version stated as 2025; earlier versions 2021 and 2017 remain available
- URL: https://owasp.org/www-project-top-ten/
- Relevance: Web application risk awareness
- Findings: The project page describes the Top 10 as a consensus awareness document for critical web application risks. It is suitable as a review lens. It is not evidence that Election Watch has been certified against those risks.

### R10. OWASP Application Security Verification Standard
- Author: OWASP ASVS project
- Year: ASVS 5.0.0, published 30 May 2025
- URL: https://owasp.org/www-project-application-security-verification-standard/
- Relevance: Security verification framework for Chapter 6
- Findings: ASVS provides security requirements for designing, developing, and testing web applications. Requirement identifiers should include the version, for example `v5.0.0-1.2.5`. The existing audit used an ASVS verification matrix; the report must say which ASVS version that matrix used before mapping findings.

### R11. OpenAPI Specification publications
- Author: OpenAPI Initiative
- Year: site accessed 2026
- URL: https://spec.openapis.org/
- Relevance: API documentation method
- Findings: The site publishes the authoritative OpenAPI specifications. Election Watch does not currently ship an OpenAPI document. An appendix API reference should be derived from the implemented routes, and should not invent an OpenAPI contract that the repository does not contain.

### R12. IEEE Reference Guide
- Author: IEEE
- Year: the fetched guide text identifies version 11.12.2018; secondary library pages mention later updates
- URL: https://journals.ieeeauthorcenter.ieee.org/wp-content/uploads/IEEE-Reference-Guide.pdf
- Relevance: Default referencing style
- Findings: IEEE citations are numbered in square brackets and listed in order of first citation. No University of The Gambia referencing rule was found, so IEEE is the proposed default unless the department specifies another style.

## Electronic voting research and official guidance

### R13. Helios: Web-based Open-Audit Voting
- Author: Ben Adida
- Year: 2008
- URL: https://www.usenix.org/conference/17th-usenix-security-symposium/helios-web-based-open-audit-voting
- Paper: https://www.usenix.org/legacy/event/sec08/tech/full_papers/adida/adida.pdf
- Relevance: Related open-audit voting system
- Findings: Helios is presented as a web-based open-audit voting system using cryptographic auditing. The paper states that Helios does not attempt to solve coercion, and that ballot privacy depends on trusting the Helios server as the single trustee, while integrity is intended to be publicly auditable. Election Watch must not be described as providing Helios-style open audit or end-to-end verifiability.

### R14. helios-server repository
- Author: Ben Adida
- Year: repository accessed 2026; creation year not established from the fetched page
- URL: https://github.com/benadida/helios-server
- Relevance: Implementation counterpart of Helios
- Findings: The fetched GitHub page confirmed the repository identity and little else. Feature comparison must rely on the 2008 paper and any later source that is actually opened, not on assumptions about the current Helios deployment.

### R15. ElectionGuard project site
- Author: ElectionGuard project
- Year: site accessed 2026
- URL: https://www.electionguard.vote/
- Relevance: End-to-end verifiable election toolkit
- Findings: ElectionGuard is described as an open-source SDK for adding end-to-end verifiability and supporting post-election audits. It is a comparison point for a property Election Watch does not implement.

### R16. ElectionGuard: a Cryptographic Toolkit to Enable Verifiable Elections
- Author: Josh Benaloh, Michael Naehrig, Olivier Pereira, and Dan S. Wallach
- Year: 2024
- URL: https://www.usenix.org/conference/usenixsecurity24/presentation/benaloh
- Paper: https://www.usenix.org/system/files/usenixsecurity24-benaloh.pdf
- Relevance: Peer-reviewed account of verifiable elections
- Findings: The paper defines end-to-end verifiable elections as elections whose integrity can be checked without trusting the election software, hardware, or personnel outside the observer's control. It reports deployments alongside existing election systems. Election Watch stores a SHA-256 snapshot hash, but the public API evidence so far does not show voter or observer verification of that hash. The literature review must keep this distinction explicit.

### R17. SoK: Verifiability Notions for E-Voting Protocols
- Author: Veronique Cortier, David Galindo, Ralf Kusters, Johannes Muller, and Tomasz Truderung
- Year: 2016
- URL: https://doi.org/10.1109/SP.2016.52
- Open copy: https://members.loria.fr/VCortier/files/Papers/SP16.pdf
- Relevance: Definition of verifiability
- Findings: The paper surveys formal definitions of verifiability and argues that a judge should accept a run only when the announced result corresponds to the voters' choices, within a stated tolerance. This gives Chapter 2 a precise basis for saying what Election Watch does not claim.

### R18. Securing the Vote: Protecting American Democracy
- Author: National Academies of Sciences, Engineering, and Medicine; committee co-chairs Lee C. Bollinger and Michael A. McRobbie
- Year: 2018
- URL: https://nap.nationalacademies.org/catalog/25120/securing-the-vote-protecting-american-democracy
- Readable chapter: https://www.nationalacademies.org/read/25120/chapter/2
- Relevance: Limits of internet voting
- Findings: The report recommends that the internet should not be used to return marked ballots, and that internet voting should not be used until robust guarantees of secrecy, security, and verifiability exist. It also finds that blockchain methods do not by themselves solve the main security requirements of voting. These findings are about public elections in the United States. They can frame residual risk for a campus internet voting system, but they must not be rewritten as findings about UTG.

### R19. NIST Voting programme
- Author: National Institute of Standards and Technology
- Year: programme page accessed 2026
- URL: https://www.nist.gov/itl/voting
- Relevance: Official voting systems research context
- Findings: NIST supports voting system guidelines, test laboratory accreditation, and research on accessibility, cybersecurity, and interoperability. The page does not evaluate Election Watch.

### R20. NIST security recommendations for voting systems
- Author: National Institute of Standards and Technology
- Year: page dated 28 August 2020
- URL: https://www.nist.gov/itl/voting/security-recommendations
- Relevance: Internet exposure of voting systems
- Findings: NIST states that voting systems connected to the internet are exposed to online attacks and recommends isolation of voting systems from internet-facing systems. Election Watch is an internet-connected campus voting system. The report should treat this as a residual architectural risk, not as a claim that the recommendation legally binds UTG.

### R21. NIST Cybersecurity Framework Election Infrastructure Profile, NIST VTS 200-1
- Author: National Institute of Standards and Technology
- Year: 2024
- URL: https://csrc.nist.gov/pubs/vts/200/1/final
- PDF: https://nvlpubs.nist.gov/nistpubs/vts/NIST.VTS.200-1.pdf
- Relevance: Election cybersecurity risk framing
- Findings: The profile is a voluntary, risk-based approach for election infrastructure. It supplements rather than replaces other standards. It can inform Chapter 6 threat discussion without being presented as a certification target that Election Watch has met.

### R22. Voluntary Voting System Guidelines
- Author: U.S. Election Assistance Commission, with NIST technical support
- Year: VVSG 2.0 adopted 10 February 2021
- URL: https://www.nist.gov/itl/voting/voluntary-voting-system-guidelines-vvsg
- Requirements PDF: https://www.eac.gov/sites/default/files/document_library/files/Voluntary_Voting_System_Guidelines_Version_2_0.pdf
- Relevance: Principles for voting system security, accessibility, and auditability
- Findings: VVSG 2.0 is a set of specifications against which voting systems can be tested for functionality, accessibility, and security. It is a United States certification framework. Election Watch has not been tested against VVSG, and the report must not imply otherwise. Selected principles, such as audit evidence and integrity of the count, remain useful comparison criteria.

## University project reports and guidelines

### R23. Design and Implementation of Secure Electronic Voting System in Mountain Top University
- Author: Daniella Ogheneruemu Umogun
- Year: 2024
- URL: https://repository.mtu.edu.ng/bitstream/14/download
- Relevance: Completed undergraduate electronic voting report
- Findings: The report uses a conventional academic structure: declaration, certification, abstract, introduction, literature review, analysis and design, implementation, conclusion, and references. The abstract claims end-to-end encryption, multi-factor authentication, and user acceptance results. Those claims are not transferable to Election Watch. The structural lesson is useful; the security claims illustrate the kind of unsupported language this report must avoid.

### R24. Design and Implementation of an Electronic Voting System for Christian Service University College
- Author: John Tanko, Ahmed Mustapha, and Beyin Nana Kwame
- Year: 2019
- URL: http://ir.csuc.edu.gh:8080/jspui/bitstream/123456789/751/2/1386%20-%20Design%20%26%20Implementation%20Of%20An%20Electronic%20Voting%20System%20For%20Christian%20Service%20University%20College.pdf
- Relevance: Student-election project report
- Findings: The thesis follows introduction, literature review, methodology, results, and conclusion. It positions the system against an existing SurveyMonkey process at that college. Election Watch can similarly compare against the prior campus process only where evidence exists.

### R25. A Blockchain Based Approach for Secure E-Voting System
- Author: M. D. Sanjaya
- Year: 2019
- URL: https://dl.ucsc.cmb.ac.lk/jspui/bitstream/123456789/4208/1/2014CS128.pdf
- Relevance: Undergraduate report structure and evaluation chapter
- Findings: The thesis uses declaration, abstract, introduction, literature review, design, implementation, results and evaluation, and conclusions. It claims end-to-end verification through a blockchain proof of concept. That claim is specific to that project and is also in tension with the National Academies finding that blockchain does not by itself secure internet voting.

### R26. Design and Development of a Secured Electronic Fingerprint Voting System
- Author: Foo Hong Zee
- Year: 2021
- URL: http://eprints.utar.edu.my/4287/1/17ACB06085_FYP.pdf
- Relevance: Formal undergraduate report organisation
- Findings: The report includes declaration, acknowledgement, abstract, contents, lists of figures and tables, abbreviations, six chapters, references, and appendices. Chapter organisation is introduction, literature review, system design, implementation and testing, evaluation, and conclusion. This is close to the requested Election Watch structure, although Election Watch needs separate security, testing, and deployment chapters because those evidence bases already exist.

### R27. Final-year project report writing guidelines, International Islamic University
- Author: International Islamic University, Malaysia, Faculty of Engineering and Technology
- Year: not stated on the fetched extract
- URL: https://www.iiu.edu.pk/wp-content/uploads/downloads/faculties/fet/me/FYP_Report_Writing_Guidelines.pdf
- Relevance: Common academic report expectations
- Findings: The guidelines require a title page, an abstract of not more than one page, contents, lists of tables and figures, acknowledgements, introduction, methodology chapters, conclusion, appendices, and references. Figures and tables must be cited in the text. This supports restoring formal lists in the comprehensive report.

### R28. Course manual for the final year project, University of the West Indies
- Author: University of the West Indies, Department of Computing and Information Technology
- Year: not independently confirmed beyond the hosted PDF
- URL: https://sta.uwi.edu/fst/dcit/sites/default/files/dcit/BSC%20PROJECT%20MANUAL.pdf
- Relevance: Assessment expectations
- Findings: The manual includes conclusions, lessons learned, recommendations, and a statement of project completion. It also includes financial considerations, which are outside the evidence currently available for Election Watch and should not be invented.

## Institutional context sources

### R29. University of The Gambia computer science course description
- Author: University of The Gambia, Department of Science and Technology, as reproduced on a third-party site
- Year: September 2006 on the reproduced document
- URL: https://studylib.net/doc/7637764/utg-computer-science--cps--major-and-minor-description
- Relevance: Confirmation that UTG has a senior project course
- Findings: The reproduced description lists CPS401, Senior Research and Development Project. It does not provide report formatting rules. It is not an official current UTG handbook and must be cited cautiously, if at all.

### R30. UTGSU 24th Executive Council takes oath of office
- Author: Information and Communications Ministry, UTGSU
- Year: 2026, 16 May 2026
- URL: https://utgsu.utg.edu.gm/24th-executive-council-take-oath-of-office/
- Relevance: Public evidence that UTGSU conducts an electoral transition
- Findings: The union site reports that the 24th Executive Council took the oath after an electoral process. It does not describe the voting method, queues, campuses, or use of Election Watch.

### R31. Ismaila Fadera wins UTG Student Union presidency
- Author: Awa Colley, The Gambia Journal
- Year: 2026, 1 May 2026
- URL: https://gambiaj.com/society/ismaila-fadera-wins-utg-student-union-presidency-in-closely-contested-poll/
- Relevance: Public report of a UTGSU election result
- Findings: The article reports vote totals for the presidential contest and names elected officers. It does not document the prior voting procedure or establish that Election Watch was used.

### R32. Tune in to Insight UTG, UTGSU elections
- Author: University of The Gambia Students' Union
- Year: 2025, 10 March 2025
- URL: https://utgsu.utg.edu.gm/tune-in-to-insight-utg-a-special-focus-on-the-forthcoming-utgsu-elections/
- Relevance: Public evidence of a UTGSU Electoral Commission
- Findings: The notice identifies Hon. Lamin Ceesay as Chairperson of the UTGSU Electoral Commission ahead of the March 2025 elections. It does not provide a technical description of the voting process.

## Sources requested but not fully inspectable in this phase

| Source | Status |
|--------|--------|
| Full ISO/IEC/IEEE 42010:2022 text | Paywalled. Only the public abstract was used. |
| Full ISO/IEC/IEEE 29148:2018 text | Paywalled. Only the public abstract and contents extract were used. |
| Google Scholar, IEEE Xplore, ACM Digital Library | Used as discovery portals, not as cited works. |
| Official UTG final-year report template | Not found online. |
| Helios repository contents beyond the landing page | Not inspected in depth. |
