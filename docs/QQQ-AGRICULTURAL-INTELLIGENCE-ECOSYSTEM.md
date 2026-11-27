# QQQ Agricultural Intelligence Ecosystem — Uganda / East Africa

**Version:** 1.0.0  
**Review date:** 2026-11-27  
**Parent:** QQQ Smart-A Ultra / QQQ Ω Meta-Intelligence  
**Status:** Desk research and integration design; no partner integrations verified or activated  
**Evidence standard:** Official/vendor pages are vendor-reported unless independently validated; F6S listings are community profile data; independent pilot evidence is labelled separately.

## 1. Executive assessment

The supplied material points to a useful architecture opportunity: combine farm identity and field evidence, offline advisory, geospatial/remote sensing, market intelligence, value-chain transactions, insurance/credit risk signals and an existing ERP into one governed agricultural intelligence fabric.

The strongest architectural pattern is **federated integration, not one monolithic AgTech product**:

1. **Field and farmer record:** verified identity, farmer/group/plot relationships, consent, plot boundaries and crop-season records.
2. **Agronomic and earth-observation evidence:** field observations, satellite/weather, soil and crop-cycle observations with resolution, time and provenance.
3. **Farmer-facing intelligence:** offline/local-language advisory, market prices, weather and extension referrals.
4. **Value-chain and financial operations:** buyer/seller linkage, produce quality/weights, credit and insurance evidence, payments and settlement records.
5. **ERP and operations:** procurement, inventory, manufacturing, quality, accounting, sales and traceability in the operational system of record.
6. **QQQ intelligence and governance:** cross-source understanding, forecast evaluation, explainable recommendations, risk controls, learning and long-term outcome measurement.

The platforms reviewed are complementary; none should be treated as the sole source of truth for the whole chain. Integration must be demonstrated through contracts, permission checks, sandbox data and independent evaluation before any live connection.

## 2. Evidence review — products and organisations

### 2.1 CropSense AI — field intelligence plus financial risk infrastructure

**What the supplied website and official product pages describe**
- A field-level intelligence layer combining satellite, agronomic, climate, market and financial signals.
- YieldRank for credit-risk intelligence, including farm productive capacity, environmental exposure, score/risk-band outputs, bulk applicant scoring and monthly monitoring.
- YieldSecure for parametric agricultural insurance, with quote/policy APIs, index-trigger status and webhook events.
- API integration for portals, loan-origination/core-banking and insurance systems.
- Its published FAQ says it is infrastructure, not the lender or insurer; the partner institution retains the final credit/cover decision.

**Pilot headline check**
- The supplied headline is supported by a Guardian Nigeria article dated 17 July 2026. It reports that CropSense said it expanded YieldRank access after a pilot with selected financial institutions that began in January 2026 and that model performance was checked against real lending portfolios.
- This establishes that the news report and company claim exist. It does **not** independently establish model accuracy, reduced default rates, bias performance, or representative validation across African countries. No public institution names, complete sample sizes, confusion matrices, calibration results or independent evaluation report were established from the public material reviewed.
- CropSense says model-performance information (yield-prediction error, alert precision/recall, ground-truth sample size, crops and geographies) is available to partners under review and encourages institutions to back-test against their own portfolios. Treat those as diligence items, not assumed results.

**QQQ treatment:** HIGH-PRIORITY MODEL/API CANDIDATE — REPORTED PRODUCT CAPABILITIES; PILOT OUTCOME CLAIM REQUIRES PARTNER-LEVEL EVIDENCE.

**Required diligence before any financial use**
- Request model card, methodology, feature definitions, training/validation date ranges, geographies/crops, ground-truth sample size and independent validation.
- Back-test on the bank's historical portfolio with out-of-time and out-of-region holdouts; assess calibration, discrimination, stability, false approvals/declines and portfolio loss outcomes.
- Test fairness and error distribution by geography, crop, farm size, gender and farmer-group type where lawful and consented.
- Require explainable risk factors, an appeal/review path and human underwriting; never let one score be the only basis for a consequential credit decision.
- Check consent, lawful purpose, data minimisation, retention, correction/deletion rights, access logs and cross-border transfers.
- For parametric cover, independently validate index design, basis risk, trigger source, event timestamps, payout calculations, exclusions and dispute handling.

### 2.2 AgriNet Uganda — agribusiness marketplace, operations and Odoo footprint

**What is supported**
- AgriNet's own site describes agricultural market information, input/output market linkage, brokerage, produce collection, weighing/quality verification, direct farmer payments, supply-chain management and agro-processing.
- Its public Odoo information page lists installed applications including Sales, Invoicing, Website, Inventory, Accounting, Purchase, POS, eCommerce, Manufacturing, Expenses, Studio, HR-related apps, Barcode and Uganda Accounting localisation.
- This is useful evidence that a public AgriNet Odoo instance exposes a substantial ERP application footprint. It does not prove that every module is actively configured, integrated to field telemetry, or used as a complete farm-management platform.

**Material data inconsistency**
AgriNet's public pages do not present one consistent network count:
- Main site: 500 agents, 4,000 farmers and 120 farmer organisations.
- About page: 500+ agents, 40,000+ farmers and 200 farmer organisations.
- LinkedIn profile: 300+ agents, 4,000 farmers and 120 farmer organisations.

Record these as **REPORTED / CONFLICTED** until AgriNet confirms definitions, as-of dates, active vs cumulative counts, deduplication and the farmer/organisation denominator. Do not import one number into QQQ KPIs as VERIFIED.

**QQQ treatment:** OPERATIONAL ERP / MARKET-LINKAGE REFERENCE; ODOO APP FOOTPRINT OBSERVED; NETWORK METRICS CONFLICTED.

### 2.3 Lima (Astrid Technology Limited) — offline-first farmer knowledge and on-device advisory

**What the official Lima site describes**
- Native Android, offline-first crop/livestock/pest/fertiliser knowledge, natural-language retrieval and an on-device photo model for common bean, cassava, maize and coffee diseases.
- The site lists seven interface languages: English, Kiswahili, Luganda, Runyankore, Acholi, Ateso and Lugbara.
- It says the photo check only responds above a stated 70% confidence threshold and otherwise defers to an extension officer; it explicitly says Lima complements rather than replaces professional agricultural expertise.
- Weather forecasts require connectivity and are cached; knowledge-base updates are delivered through app updates, with online knowledge sync marked as in development.

**Critical maturity distinction**
- Lima's published impact indicators are labelled “Awaiting pilot data”.
- Its six-month, three-district Uganda pilot is described as planned and subject to partner collaboration/resources; the site says it has not yet started.
- The company says the Android app is available by direct install for partners/pilot farmer groups ahead of wider public release.

**QQQ treatment:** HIGH-PRIORITY OFFLINE ADVISORY REFERENCE; PRODUCT CAPABILITIES ARE VENDOR-REPORTED; PILOT AND IMPACT RESULTS NOT YET ESTABLISHED ON THE PUBLIC PAGE.

### 2.4 ShareCARD — identity, farmer registries, traceability, finance and market linkage

**What the current official site describes**
- Offline-first field-agent registration, GPS-tagged plots, KYC/biometric identity, farmer cards, organisation dashboards and role-based access.
- Modules for field operations, finance/trade, market linkage, credit, insurance, contracts and export compliance.
- The current home page reports 4,006 verified farmers live, 150 active field agents and 22 regions in Uganda; it separately reports a 143,000 farmer-programme pipeline in activation and “thousands” of farmers verified on the live platform.
- The site describes its own consent-gated collection and role-based access approach.

**QQQ treatment:** HIGH-PRIORITY FARMER IDENTITY / TRACEABILITY / FIELD-OPERATIONS INTEGRATION CANDIDATE. Counts and compliance statements remain vendor-reported until reconciled to a dated, independently auditable deployment extract.

**Privacy design:** biometric identifiers and precise plot/farmer location are high-sensitivity data. QQQ should not ingest raw biometrics. Use scoped identity assertions or a partner-generated opaque farmer ID; request only the minimum plot and transaction data required for a declared purpose.

### 2.5 M-Omulimisa — AgroMet advisories and market intelligence

**What official pages describe**
- Location-specific AgroMet advice and market-price intelligence through SMS, WhatsApp, email, mobile app, web and USSD channels.
- Local-language advisories, weekly weather guidance and bi-weekly market-information updates are described on its service pages.
- Its public service preview shows market-price movements, forecasts for upcoming collection periods and farmer selling guidance.
- Its broader site describes AI-powered extension/advisory over SMS and voice, plus insurance and digital farmer services.

**Correction to the supplied synthesis:** the available M-Omulimisa pages support mobile advisory, AgroMet, market intelligence and conversational AI advisory claims. They do **not** establish the specific claim that M-Omulimisa provides the same on-device leaf-photo disease classifier described on Lima's site. Keep the two capabilities separate unless M-Omulimisa supplies model/app evidence.

**QQQ treatment:** HIGH-PRIORITY LOCAL MARKET / AGROMET FEED CANDIDATE; forecast accuracy and price-data coverage must be measured against timestamped market observations.

### 2.6 Everlend Agritech — input credit, training and market access

- The F6S snapshot contains two Everlend entries with differing founding years (2021 and 2024); treat this as a duplicate/profile inconsistency, not two separate firms.
- Everlend's own website currently describes seed/input credit, field-agent training, buyer linkage and AI-assisted agricultural insights; it self-reports 300+ farmers, 90%+ repayment and eight districts.
- These are company-published claims. No independently audited repayment cohort, APR/fee schedule, credit-risk model validation, borrower outcome study or farmer-consent evidence was established in this desk review.

**QQQ treatment:** POTENTIAL INPUT-FINANCE / OFFTAKE PARTNER; verify legal entity, lending partner, product terms, total borrower cost, cohort definition, repayment data and complaint/appeal process.

### 2.7 Earth Signal — emerging student-led Uganda concept

- NTV Uganda reported on 23 November 2026 that a student-led Ugandan startup is developing a platform combining NASA satellite data and ground information to support farming decisions and space-agriculture research.
- This validates a current reported initiative and a potential research/innovation contact. It does not establish an operational commercial service, API, field-sensor network, farmer deployment or production forecast accuracy.

**QQQ treatment:** WATCHLIST / RESEARCH COLLABORATION CANDIDATE; NOT A VERIFIED PRODUCTION DATA PROVIDER.

### 2.8 NileOrbital Aerospace and KijaniSpace — space/IoT ecosystem, not interchangeable vendors

- NileOrbital's public site describes Earth-observation and satellite solutions relevant to agriculture, financial inclusion and climate adaptation. Its agriculture page describes a research project involving NileOrbital, Dojo Hub and Makerere University, including surveys, interviews, a proposed business model and feasibility work.
- KijaniSpace is an EU-funded regional project (2024–2027) using Copernicus Earth Observation and IoT resources for climate-smart crop and fish-farm applications. Its project listing reports two use cases and ten pilot-farm demonstrations.
- A KijaniSpace innovation-programme call listed 16 November 2026 as its application deadline; that date has passed as of this review.

**QQQ treatment:** ECOSYSTEM / RESEARCH / CAPACITY-BUILDING SOURCES. Do not label KijaniSpace as one Ugandan vendor or infer a live satellite API from participation in a research programme.

### 2.9 F6S Uganda list — useful discovery, not a verified ranking

The supplied F6S page is a community snapshot dated 1 November 2026, not an official regulator, sector census or independently scored league table. It includes agritech as well as adjacent fintech, food, water, climate, logistics and materials organisations. It lists Everlend twice with inconsistent dates.

Suggested taxonomy:
- Direct agriculture / market / farm platforms: AgriNet, Everlend, Agrosahas, Marjoz (verify activity and scope).
- Data, farmer identity and traceability: ShareCARD.
- Finance / WASH / rural infrastructure adjacency: WaterKit.
- Climate / circular materials adjacency: GreenFlux Bio Tech, Timeless Bamboo.
- Broad innovation holding / portfolio: Lukanga Group.
- Early-stage or sparse public evidence: Shamba Vue, NewDay Sustainable Development Agency.

Do not assign market share, rank or investment readiness from F6S listing order or profile descriptions alone.

## 3. Correcting the Uganda agriculture statistics in the supplied draft

The supplied draft used “24.1% of GDP, 33% of export earnings, 70% of employment” without a reference year. Those numbers can be traced to older FY2021/22-era summaries, but they should not be presented as current 2026 indicators.

For a dated FY2024/25 baseline:
- UBOS preliminary GDP release reports agriculture at 26.2% of GDP in FY2024/25, up from 24.6% in FY2023/24.
- MAAIF's 2026 Statistical Abstract also reports 26.2% GDP contribution and 38.5% of export earnings, and says agriculture employs close to 70% of the population.
- UBOS's 2024/25 Harmonised Integrated Survey presentation reports 53.3% of employed persons aged 15+ in agriculture, forestry and fishing in 2024/25, down from 57.1% in 2023/24.

These employment figures use different denominators/measurement sources, so store each source definition and do not average them. For business planning, cite the exact measure, population, year and method. The “10–20% of yield potential” statement in the supplied draft was not substantiated by the sources reviewed and should remain UNKNOWN until a crop-specific yield-gap study is cited.

## 4. Important regulatory correction — EUDR

ShareCARD's public page states an EUDR date of 30 December 2026. The European Commission's current schedule distinguishes:
- Large and medium operators/traders: 30 December 2026.
- Most micro and small enterprises: 30 June 2027.
- Newly added Annex I products: 30 December 2027.

EUDR is commodity/product-scoped; it is not a generic certification for every farm or every crop. A GPS polygon by itself is not EUDR compliance. The relevant supply chain still needs the required product/plot provenance, legality and deforestation-free due-diligence evidence and the applicable Information System process. QQQ should store operator role, SME status, relevant commodity/product, plot geolocation provenance, production date, source evidence, due-diligence reference and rule/version date.

## 5. QQQ Ω / Smart-A Ultra integration blueprint

Map the agricultural domain to the 19-layer QQQ stack:

| QQQ layer | Agricultural domain application | Minimum evidence |
|---|---|---|
| L0 Reality | Farmer, household/group, organisation, plot, crop cycle, livestock unit, buyer, input, loan, policy, commodity and market | Stable IDs, steward, valid time and source of truth |
| L1 Data | Satellite pixels, weather, field notes, sensor readings, photos, GPS, transaction/ERP events | Original record, unit, timestamp, location precision, source and consent/purpose |
| L2 Information | Harmonised plot/crop-season records, market snapshots, soil/weather summaries, input/output ledgers | Data dictionary, transformation lineage, units and freshness |
| L3 Knowledge | NARO/MAAIF/UCDA/DDA/UNBS guidance, validated agronomy and product rules | Source citation, version, crop/region scope and review/expiry |
| L4 Understanding | Crop × stage × soil × weather × location × management context | Context features, relationships, assumptions and uncertainty |
| L5 Intelligence | Crop health, yield forecasts, anomaly/disease flags, market forecasts and credit/insurance risk signals | Model card, calibration, error metrics, sample, limits and explanation |
| L6 Wisdom | Farmer benefit, affordability, fairness, food safety, soil/water stewardship and climate resilience | Stakeholder-impact assessment and hard veto checks |
| L7 Decision | Extension referral, procurement, harvest timing, credit/insurance review, buyer allocation | Human owner, rationale, delegated authority and appeal path |
| L8 Action | Odoo order/receipt/payment, advisory delivery, approved field task or partner API call | Exact authorization, idempotency, execution receipt and audit trail |
| L9 Outcome | Yield, grade, losses, repayment, price received, claim payout, water/input use | Baseline, observed outcome, horizon and attribution limits |
| L10 Learning | Compare forecast/advisory/credit decision with actual season outcome | Forecast snapshot, actual result, lesson and root-cause confidence |
| L11 Adaptation | Update advisory rules, source freshness policy or model version | Change proposal, test set, owner, reviewer and rollback |
| L12 Optimization | Improve input use, field coverage, collection routing, inventory and service delivery | Controlled comparison, cost/quality trade-offs |
| L13 Innovation | New crop advisory, local data, product, finance or climate-resilience experiment | Experiment protocol, user need and evaluation decision |
| L14 Foresight | Seasonal scenarios, drought/flood/pest risk, price outlook and portfolio stress | Forecast origin time, horizon, probability/range and later score |
| L15 Strategic Navigation | Crop/value-chain KPIs, district/cooperative scorecards, finance and service coverage | Objective → KPI → formula → target → source → report → feedback |
| L16 Meta-Intelligence | Audit model validity, data coverage, bias, source freshness and reviewer disagreement | Independent evaluation, drift, calibration and measurement-validity record |
| L17 Continuous Evolution | Release controlled schema, models, integrations and operating procedures | Exact version, tests, security review, staging, rollback and release approval |
| L18 Lasting Value | Durable farmer income/market access, productivity, resilience, inclusion and natural-capital outcomes | Multi-season evidence, total cost, stakeholder distribution and negative externalities |

### Proposed integration pattern

```text
OFFLINE FIELD APPS / AGENTS / COOPERATIVES / FARMERS
        |  consented sync; offline queue; deduplication
        v
FARMER + ORGANISATION + PLOT IDENTITY / CONSENT REGISTRY
        |
        +--> EARTH OBSERVATION / WEATHER / SOIL / SENSOR EVIDENCE
        +--> LIMA / M-OMULIMISA ADVISORY & MARKET SIGNALS
        +--> CROP SENSE RISK / INSURANCE APIs (if contractually approved)
        +--> SHARECARD IDENTITY / TRACEABILITY / TRANSACTION EVIDENCE
        +--> AGRINET / ODOO ERP OPERATIONS
                         |
                         v
              QQQ CANONICAL EVENT + EVIDENCE LAYER
              provenance / unit / timestamp / consent
              source rights / freshness / quality / conflicts
                         |
              +----------+-----------+
              |                      |
              v                      v
       TIME-SERIES / GEO DATA    ERP / BUSINESS RECORDS
       aggregated telemetry     orders, stock, quality,
       not raw write flood       manufacturing, accounting
              |                      |
              +----------+-----------+
                         v
              QQQ INTELLIGENCE + META-INTELLIGENCE
              forecast / recommendation / evaluation
                         |
                         v
              HUMAN-APPROVED WORKFLOW GATEWAY
                         |
                         v
              ODOO / PARTNER SYSTEM / FARMER CHANNEL
                         |
                         v
              OUTCOME + LEARNING + LASTING VALUE
```

**Integration principle:** Odoo remains the transactional system of record for the operational modules it actually runs. High-frequency telemetry should be buffered and stored in a suitable time-series/event service; only validated aggregates, exceptions and approved business events should enter ERP workflows. Do not send actuator commands directly from an unreviewed model output.

## 6. Canonical QQQ entities and integration contracts

Minimum logical entities:
- `farmer_party`, `farmer_group`, `organisation`, `consent_grant`, `identity_reference`
- `farm_plot`, `plot_boundary_version`, `crop_cycle`, `crop_observation`, `field_visit`
- `earth_observation_scene`, `weather_observation`, `soil_sample`, `sensor_device`, `telemetry_event`
- `advisory`, `advisory_delivery`, `extension_referral`, `farmer_feedback`
- `market_price_observation`, `buyer_demand`, `produce_lot`, `weighment`, `quality_assessment`
- `input_order`, `stock_move`, `purchase_order`, `manufacturing_order`, `invoice`, `payment`
- `credit_assessment`, `insurance_quote`, `insurance_policy`, `trigger_event`, `claim`
- `forecast_run`, `model_version`, `recommendation`, `human_decision`, `action_receipt`, `outcome_record`, `learning_cycle`

Every event should have:
`event_id, tenant_id, subject_id, source_system, source_record_id, observed_at, recorded_at, geo_reference, unit, schema_version, consent_purpose, data_classification, provenance_ref, deduplication_key, evidence_state`.

Provider adapters should be contract-tested with synthetic data first. Keep secrets in a runtime secret manager. Avoid putting farmer names, phone numbers, raw biometrics, precise plot geometry or credit files into general model prompts.

## 7. Agriculture-specific KPIs for QQQ

| KPI | Definition | Guardrail |
|---|---|---|
| Plot Verification Coverage | plots with accepted boundary/source evidence ÷ plots in scope | Publish boundary accuracy and date, not only a count |
| Farmer Consent Coverage | records processed under a valid consent/purpose or other documented lawful basis ÷ records processed | Missing/expired basis blocks processing |
| Field Data Freshness | in-scope field records within domain-specific freshness SLA ÷ in-scope field records | Satellite revisit and sensor heartbeat are different |
| Crop-Stage Classification Quality | independently checked correct crop-stage assignments ÷ labelled validation sample | Report crop/region/sample-size splits |
| Yield Forecast WAPE | sum absolute forecast error ÷ sum absolute actual yield | Score per crop, season, geography and horizon; document zero-denominator policy |
| Disease Alert Precision / Recall | true alerts ÷ all alerts; true alerts ÷ all confirmed cases | Need field-confirmed ground truth and false-negative review |
| Advisory Timeliness | advisories delivered before their action deadline ÷ advisories due | Delivery is not adoption |
| Advisory Adoption | recommendations applied and confirmed at follow-up ÷ recommendations due for follow-up | Separate farmer-reported and independently verified |
| Market Price Coverage | valid timestamped commodity-market observations ÷ expected observations | Track source, grade, unit, market and missingness |
| Market Forecast WAPE / Bias | forecast error and signed bias by commodity-market-horizon | Do not report a single blended score |
| ERP Traceability Completeness | batches with links to input lots, process, quality and dispatch records ÷ batches assessed | Reconcile Odoo records with physical stock checks |
| Credit Model Calibration | observed default frequency vs predicted risk bands | Validate per cohort and through time; not accuracy alone |
| Credit Fairness Gap | difference in error/approval metrics among lawful and sufficiently sampled groups | Small groups: report uncertainty; do not infer fairness from low sample |
| Insurance Basis Risk | insured losses without payout + payouts without corresponding loss, by peril | Independent trigger-source review |
| Farmer Net Price Realisation | farmer net received per quality-adjusted unit after fees/transport/credit deductions | Reconcile with payment proof and quality/weight |
| Water Productivity | marketable output per unit of water used | Requires measured water denominator and crop boundary |
| Input Use Efficiency | output/quality per unit of seed, nutrient, water or energy input | Evaluate environmental and yield trade-offs |
| Agent Data Quality | records passing audit ÷ agent-submitted records sampled | Stratify by agent, district and collection method |
| Durable Farmer Value | verified multi-season net income/productivity/resilience change vs baseline/comparison | Include programme cost and distribution of benefits |

## 8. Foresight and model-evaluation requirements

All forecasts need:
- forecast creation timestamp, target period, geography, crop/commodity, unit and model version;
- input source cut-off time (no future leakage);
- point estimate plus interval or probability distribution where feasible;
- baseline model and naive comparator;
- out-of-time validation by crop and season;
- actual outcome capture and immutable forecast snapshot;
- WAPE/MAE/RMSE and bias for numeric outcomes; Brier score and calibration for probabilities; interval coverage for ranges;
- model drift, crop/region generalisation and missing-data analysis.

For YieldRank or other credit models, add lender-specific historical back-testing and out-of-time validation, default/repayment outcome definitions, calibration, adverse-impact review and human appeal. Vendor claims do not substitute for the institution's own model-risk approval.

## 9. Regulatory, data and operational guardrails

- EUDR: apply the current European Commission dates and product/operator scope; do not say “all farmers must comply from 30 December 2026”. Distinguish large/medium operators from most micro/small enterprises and verify the current Annex I scope before a product decision.
- Farmer data: document purpose, consent/lawful basis, controller/processor roles, retention, access/correction/deletion, incident response and cross-border processing.
- Geospatial: record coordinate reference system, boundary source, accuracy, acquisition time, precision class and allowed uses.
- Financial profiling: provide meaningful explanations, human review, fairness testing and a correction/appeal channel.
- Advisory: show source and last-updated date; distinguish guidance from diagnosis; refer uncertain/high-impact cases to qualified extension services.
- Field automation: sensor/forecast thresholds can create alerts and work orders, but irrigation or machinery actuation requires validated bounds, local fail-safe, manual override and monitoring.
- Offline operation: ensure conflict resolution and idempotent sync; never assume the newest device timestamp is authoritative without clock-quality checks.
- Cybersecurity: isolate tenants, protect field-agent devices, apply least privilege, encrypt data, rotate credentials and audit exports.

## 10. Source register (reviewed 2026-11-27)

**Independent / institutional**
- UBOS, Preliminary Annual GDP 2024/25, 29 May 2025: https://www.ubos.org/wp-content/uploads/publications/AGDP-2024_25-PRELIMINARY-ESTIMATES.pdf
- MAAIF, Statistical Abstract 2026: https://www.agriculture.go.ug/wp-content/uploads/2026/02/MAAIF-Statistical-Abstract-.pdf
- UBOS, Uganda Harmonised Integrated Survey 2021/22 to 2024/25 presentation: https://www.ubos.org/wp-content/uploads/publications/05_2026Uganda_Harmonised_Integrated_Survey_2021-22_to_2024-25-Presentation.pdf
- European Commission, EUDR application dates and implementation: https://environment.ec.europa.eu/topics/forests/deforestation/eu-deforestation-regulation-eudr_en
- NTV Uganda, Earth Signal: From Uganda's farms to space (23 Nov 2026): https://ntv.co.ug/news/earth-signal-from-ugandas-farms-to-space

**Provider / programme sources — vendor-reported unless independently verified**
- CropSense AI home: https://www.cropsense.africa/
- CropSense YieldRank: https://www.cropsense.africa/product/yieldrank
- CropSense YieldSecure: https://www.cropsense.africa/product/yieldsecure
- CropSense API docs: https://www.cropsense.africa/api-docs
- Guardian Nigeria CropSense pilot news report (17 July 2026): https://guardian.ng/business-services/agro-care/cropsense-ai-opens-yieldrank-to-more-african-banks-after-pilot-success/
- AgriNet Uganda: https://agrinetug.net/
- AgriNet About: https://agrinetug.net/about-agrinet
- AgriNet public Odoo installation information: https://agrinetug.net/website/info
- Lima / Astrid Technology: https://lima.ug/
- ShareCARD: https://sharecardapp.com/
- M-Omulimisa: https://m-omulimisa.com/
- M-Omulimisa AgroMet and market intelligence: https://m-omulimisa.com/services/weather-and-market-information/
- Everlend Agritech: https://everlendug.com/
- NileOrbital agriculture research: https://www.nileorbital.space/satellite-technology-in-agriculture
- KijaniSpace project: https://www.lvbcom.org/project/kijanispace/

**Market-discovery source**
- F6S Uganda AgriTech community snapshot provided in the QQQ research input, dated 1 November 2026. Use only for discovery; its profiles/counts are not treated as independent verification.

## 11. Recommended next work packages

1. Create an owner-approved Uganda AgTech source register with dated evidence, source class, confidence, owner, permission and recheck date.
2. Request technical diligence packs from CropSense, AgriNet, Lima, ShareCARD, M-Omulimisa and Everlend; do not infer API access from marketing pages.
3. Build synthetic adapter contracts for CropSense YieldRank/YieldSecure, Odoo, advisory/market sources and farmer registry/traceability services.
4. Run a sandbox proof using synthetic farmer/plot/season/market data; verify lineage, permissions, units, deduplication, offline sync, forecast evaluation and audit.
5. Select one pilot value chain (for example coffee, maize, soybean or sunflower) only after stakeholder, data-rights, extension and cost review.
6. Establish a baseline and independently review farmer outcomes; only then consider limited staging integration.
7. Keep all live writes, loan decisions, insurance issuance, payments, irrigation actuation and production deployment behind their own authorized human gates.

**Disposition:** USEFUL UGANDA / AFRICA AGTECH SIGNALS IDENTIFIED / CROP SENSE PILOT NEWS VERIFIED AS REPORTED / AGRINET ERP FOOTPRINT OBSERVED BUT FARMER COUNTS CONFLICT / LIMA PILOT NOT YET STARTED ON ITS PUBLIC PAGE / SHARECARD AND EVERLEND CLAIMS VENDOR-REPORTED / EUDR DATE SPLIT CORRECTED / NO LIVE CONNECTORS OR PRODUCTION INTEGRATION.
