# Phase 1 findings and documentation strategy

Status: research and pre-writing investigation complete. Chapter writing has not started.

## 1. What the research established

Thirty-two sources were registered in `research/research-register.md`. The useful pattern across university reports is stable: preliminary pages, introduction, literature review, analysis or design, implementation, evaluation, conclusion, references, and appendices. Stronger reports also include lists of figures and tables, numbered requirements, and an evaluation chapter that separates results from claims.

The weaker reports are useful as negative examples. Several undergraduate electronic voting reports claim end-to-end encryption, end-to-end verifiability, or user-acceptance success without a measurement method that a reader can check. The Election Watch report should not follow that pattern.

Architecture sources point to the same discipline. ISO/IEC/IEEE 42010 separates the system from the description of the system. arc42 and the C4 model ask for context, containers, runtime behaviour, deployment, decisions, and risks. Diataxis keeps explanation separate from manuals. None of these sources authorises invented components.

Electronic voting literature sets a hard limit on security language. Helios and ElectionGuard treat public verifiability as a cryptographic property. The 2016 verifiability survey defines verifiability as the ability to check that the announced result matches the voters' choices. The National Academies report and NIST guidance treat internet return of marked ballots as a high-risk design. Election Watch is an internet voting and results system for campus elections. It can be documented as enforcing eligibility, one ballot, unit-scoped administration, and publication controls. It cannot be documented as end-to-end verifiable, coercion resistant, or equivalent to a VVSG-certified voting system.

No official University of The Gambia project template or referencing rule was found. IEEE referencing is the proposed default.

## 2. What the repository established

Election Watch is an implemented system with four code areas:

- `app/`: Expo student client
- `backend/`: Next.js API and IEC admin console
- `web/`: marketing and APK download site
- `shared/`: shared access and election rules

Students authenticate with Clerk and cast ballots through `POST /api/voter/ballots` after `requireVerifiedVoter`. IEC users authenticate with a password and JWT. Elections move through draft, open, and closed. Publication is separate, requires closed status and at least one ballot, writes a snapshot and hash, and cannot be undone through the unpublish route. New elections are created with roster gating enabled, even though the schema default remains false. Public candidate totals stay hidden until results are deliberately published.

The current code is ahead of several existing documents. `docs/API.md`, the December documentation set, and parts of `docs/10-project-document/main.tex` still describe earlier behaviour. The comprehensive report must be written from the code and the later audit reports.

Security work is substantial and unfinished. The original audit recorded 41/100. Phase A.2 recorded local passes for published ballot immutability and snapshot protection, with 23 passes and 2 blocked checks. Phase A is not fully verified. Production configuration was not verified. No replacement security score exists.

Testing evidence is mixed. Backend phase scripts exist. The earlier QA document still marks its functional catalogue as not executed. Performance reports contain local measurements and also record measurements that were not taken. Those distinctions must survive into Chapter 7.

## 3. Documentation strategy

The deliverable will be one academic report of the implemented system, not a proposal and not a rewrite of the application.

Writing rules:

- British English
- IEEE references unless UTG requires another style
- Past tense for completed development, present tense for current behaviour
- Claims tied to source files, reports, or cited literature
- Implemented, partial, removed, and not implemented kept separate
- No credentials, tokens, or student records
- No invented interviews, metrics, screenshots, or approvals

The existing short project document in `docs/10-project-document/` will remain untouched. The comprehensive report will live in `project-documentation/`.

Diagrams will be produced as editable Mermaid or PlantUML sources and rendered into the LaTeX report. Each diagram will show only implemented relationships.

Because the author previously asked to remove the table of contents from the short project document, the comprehensive report will include a table of contents only if that is confirmed for this full report. Academic guidelines and the requested structure both expect one.

## 4. Proposed structure

### Preliminary pages

- Title page
- Declaration, unsigned until the author supplies the wording
- Certification page, unsigned and without invented approval
- Dedication, placeholder
- Acknowledgements, placeholder
- Abstract
- Table of contents, subject to confirmation
- List of figures
- List of tables
- List of abbreviations and acronyms

### Chapter 1. Introduction

1.1 Background of the study  
1.2 Institutional and election context  
1.3 Statement of the problem  
1.4 Aim of the project  
1.5 Specific objectives  
1.6 Significance of the project  
1.7 Scope of the project  
1.8 Project limitations  
1.9 Definition of key terms  
1.10 Organisation of the documentation  

The institutional section will use public UTGSU sources only for facts those sources actually state. Author statements about queues and travel to Faraba will be labelled as project motivation unless a supporting source is provided.

### Chapter 2. Literature review and related systems

2.1 Introduction  
2.2 Overview of electoral information systems  
2.3 Traditional election management approaches  
2.4 Electronic voting systems  
2.5 Digital election monitoring systems  
2.6 Election transparency and accountability  
2.7 Voter authentication and eligibility verification  
2.8 Electronic ballot integrity  
2.9 Results dissemination  
2.10 Security and privacy in electronic elections  
2.11 Review of existing election management systems  
2.12 Comparative analysis of related systems  
2.13 Identified gaps in existing systems  
2.14 Positioning of Election Watch  
2.15 Chapter summary  

The comparison matrix will include Helios, ElectionGuard, and the reviewed university systems, using only verified features. Election Watch will be positioned as a campus election administration and monitoring system, not as a cryptographically verifiable voting protocol.

### Chapter 3. System analysis and requirements

3.1 Introduction  
3.2 Analysis of the existing election process  
3.3 Analysis of the implemented solution  
3.4 Stakeholder identification  
3.5 User roles and responsibilities  
3.6 Functional requirements  
3.7 Non-functional requirements  
3.8 Business rules  
3.9 System constraints  
3.10 Use case analysis  
3.11 Use case specifications  
3.12 Election workflows  
3.13 Requirements traceability matrix  
3.14 Chapter summary  

Requirements will be reverse-engineered from the implemented system and labelled as implemented, partial, removed, or not implemented. They will not be presented as requirements gathered from undocumented stakeholder interviews.

### Chapter 4. System design and architecture

4.1 Introduction  
4.2 Architectural overview  
4.3 Architectural design principles  
4.4 Technology stack and justification  
4.5 System context  
4.6 Application architecture  
4.7 Mobile application architecture  
4.8 Administrative dashboard architecture  
4.9 Backend architecture  
4.10 Database architecture  
4.11 Entity relationship design  
4.12 API architecture  
4.13 Authentication and authorisation design  
4.14 Election lifecycle design  
4.15 Voting workflow design  
4.16 Results aggregation design  
4.17 Notification architecture  
4.18 Caching and performance design  
4.19 Error handling architecture  
4.20 Deployment architecture  
4.21 Architectural decisions and trade-offs  
4.22 Chapter summary  

### Chapter 5. System implementation

5.1 Introduction  
5.2 Development environment  
5.3 Project organisation  
5.4 Development methodology  
5.5 User authentication implementation  
5.6 Role-based access control  
5.7 Student registration and eligibility verification  
5.8 Election creation and configuration  
5.9 Candidate management  
5.10 Polling station management  
5.11 Ballot generation and management  
5.12 Vote submission and validation  
5.13 Duplicate voting prevention  
5.14 Results computation  
5.15 Results verification and approval  
5.16 Official results publication  
5.17 Near real time results updates  
5.18 Notification implementation  
5.19 Administrative dashboard implementation  
5.20 Mobile application implementation  
5.21 Database implementation  
5.22 API implementation  
5.23 Error handling and recovery  
5.24 User interface and user experience  
5.25 Chapter summary  

Section 5.15 will state whether a separate approval step exists. Current evidence shows publication controls, not an independent results-approval board. Section 5.17 will describe polling, not sockets.

### Chapter 6. System security and election integrity

6.1 Introduction  
6.2 Security objectives  
6.3 Threat modelling  
6.4 Trust boundaries  
6.5 Authentication security  
6.6 Authorisation and privilege separation  
6.7 Voter eligibility enforcement  
6.8 Ballot integrity  
6.9 Prevention of duplicate voting  
6.10 Protection against unauthorised result modification  
6.11 Database constraints and transactional integrity  
6.12 Race conditions and concurrency control  
6.13 Official results immutability  
6.14 API security  
6.15 Input validation and sanitisation  
6.16 Session and token management  
6.17 Audit logging and accountability  
6.18 Data privacy and confidentiality  
6.19 Security testing and vulnerability assessment  
6.20 Known vulnerabilities and residual risks  
6.21 Chapter summary  

This chapter will use the original audit as the baseline and Phase A, A.1, and A.2 as remediation evidence. It will keep blocked checks and unverified production controls visible.

### Chapter 7. Testing, performance evaluation and results

7.1 Introduction  
7.2 Testing strategy  
7.3 Testing environment  
7.4 Unit testing  
7.5 Integration testing  
7.6 API testing  
7.7 System testing  
7.8 End-to-end testing  
7.9 Security testing  
7.10 Database integrity testing  
7.11 Concurrency testing  
7.12 Performance testing  
7.13 Load and scalability testing  
7.14 Usability evaluation  
7.15 Pilot testing  
7.16 Test results and analysis  
7.17 Performance optimisation  
7.18 Requirements validation  
7.19 Unresolved issues and testing limitations  
7.20 Chapter summary  

Each result will be marked passed, failed, blocked, or not executed. Local measurements will not be described as production capacity.

### Chapter 8. Deployment, operation and maintenance

8.1 Introduction  
8.2 Deployment environment  
8.3 Infrastructure architecture  
8.4 Application configuration  
8.5 Database migration procedures  
8.6 Build and deployment procedures  
8.7 Environment variable management  
8.8 Monitoring and logging  
8.9 Backup and recovery considerations  
8.10 System maintenance  
8.11 Operational troubleshooting  
8.12 Scalability considerations  
8.13 Disaster recovery considerations  
8.14 Chapter summary  

### Chapter 9. Conclusion and future work

9.1 Summary of the project  
9.2 Evaluation of project objectives  
9.3 Major achievements  
9.4 Contributions of the system  
9.5 Technical and operational limitations  
9.6 Lessons learned  
9.7 Recommendations  
9.8 Future enhancements  
9.9 Conclusion  

### References

IEEE style, with every citation checked against the research register or a newly verified source.

### Appendices

- API endpoint reference
- Database data dictionary
- Complete requirements traceability matrix
- Detailed test cases
- Security audit summary
- Performance benchmark reports
- Installation guide
- Administrator user manual
- Student user manual
- Note on the retired polling officer submission workflow, in place of a current officer manual
- Application screenshots, using synthetic data
- Selected source code
- Architectural decision records reconstructed from evidence
- Glossary

## 5. Diagram plan

The twenty requested diagrams will be drawn only after the corresponding code paths are rechecked during writing. The current evidence supports context, container, deployment, entity relationship, lifecycle, voting, publication, and trust-boundary diagrams. A polling officer workflow diagram is not supported as a current operational path.

## 6. Information gaps

The unresolved register lists sixteen gaps. The ones that most affect chapter accuracy are:

- no official UTG template
- no documented stakeholder study
- no evidence of a real election conducted on the system
- production configuration unverified
- two security checks still blocked
- functional QA cases still not executed
- performance results not production measurements
- polling officer manual no longer matches the implementation

## 7. Approval requested

Chapter writing should start only after confirmation of the following:

1. The proposed nine-chapter structure is acceptable.
2. The comprehensive report should include a table of contents, despite the earlier request to remove it from the short project document.
3. IEEE referencing is acceptable.
4. Unsigned declaration and certification pages are acceptable until approved wording is provided.
5. The polling officer appendix should describe the retired workflow rather than a current officer role.
6. Author motivation about queues and travel to Faraba may be stated as motivation, and must not be presented as a measured institutional finding unless supporting evidence is supplied.
