--
-- PostgreSQL database dump
--

\restrict 5WopGmSIPcKef8r35PdMMU6bdEz2xQfcGR4X2BUH6eA4dSGPuduffN8FGViRwwj

-- Dumped from database version 18.7
-- Dumped by pg_dump version 18.7

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

DROP INDEX IF EXISTS public.idx_transfer_tx_account_time;
ALTER TABLE IF EXISTS ONLY public.payment_requests DROP CONSTRAINT IF EXISTS ukgosdl4antcwlc7eloqhembxcm;
ALTER TABLE IF EXISTS ONLY public.transfers DROP CONSTRAINT IF EXISTS uk_transfers_idempotency_key;
ALTER TABLE IF EXISTS ONLY public.transfers DROP CONSTRAINT IF EXISTS transfers_pkey;
ALTER TABLE IF EXISTS ONLY public.transfer_transactions DROP CONSTRAINT IF EXISTS transfer_transactions_pkey;
ALTER TABLE IF EXISTS ONLY public.payment_requests DROP CONSTRAINT IF EXISTS payment_requests_pkey;
DROP TABLE IF EXISTS public.transfers;
DROP TABLE IF EXISTS public.transfer_transactions;
DROP TABLE IF EXISTS public.payment_requests;
SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: payment_requests; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.payment_requests (
    id character varying(255) NOT NULL,
    amount_minor bigint NOT NULL,
    created_at timestamp(6) with time zone NOT NULL,
    currency character varying(3) NOT NULL,
    from_account character varying(255) NOT NULL,
    from_ifsc character varying(20),
    from_name character varying(255) NOT NULL,
    idempotency_key character varying(255),
    memo character varying(255) NOT NULL,
    source_account_id character varying(255) NOT NULL,
    status character varying(20) NOT NULL,
    CONSTRAINT payment_requests_status_check CHECK (((status)::text = ANY ((ARRAY['PENDING'::character varying, 'ACCEPTED'::character varying, 'DECLINED'::character varying])::text[])))
);


--
-- Name: transfer_transactions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.transfer_transactions (
    id character varying(32) NOT NULL,
    account_number character(16) NOT NULL,
    card_id character varying(32),
    tx_channel character varying(24) DEFAULT 'USER_TRANSFER'::character varying NOT NULL,
    occurred_at timestamp with time zone DEFAULT now() NOT NULL,
    counterparty character varying(140) NOT NULL,
    counterparty_account character(16) NOT NULL,
    counterparty_ifsc character varying(13) NOT NULL,
    description character varying(240) NOT NULL,
    direction character varying(10) NOT NULL,
    debit_account character varying(80) NOT NULL,
    credit_account character varying(80) NOT NULL,
    amount_minor bigint NOT NULL,
    running_balance_minor bigint NOT NULL,
    currency character varying(3) DEFAULT 'INR'::character varying NOT NULL,
    status character varying(24) DEFAULT 'COMPLETED'::character varying NOT NULL,
    CONSTRAINT transfer_transactions_account_number_check CHECK ((account_number ~ '^[0-9]{16}$'::text)),
    CONSTRAINT transfer_transactions_counterparty_account_check CHECK ((counterparty_account ~ '^[0-9]{16}$'::text)),
    CONSTRAINT transfer_transactions_counterparty_ifsc_check CHECK (((counterparty_ifsc)::text ~ '^RFLO000[A-Z0-9]{6}$'::text)),
    CONSTRAINT transfer_transactions_direction_check CHECK (((direction)::text = ANY ((ARRAY['DEBIT'::character varying, 'CREDIT'::character varying])::text[])))
);


--
-- Name: transfers; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.transfers (
    id character varying(255) NOT NULL,
    amount_minor bigint NOT NULL,
    counterparty_account character varying(255) NOT NULL,
    counterparty_name character varying(255) NOT NULL,
    created_at timestamp(6) with time zone NOT NULL,
    currency character varying(3) NOT NULL,
    idempotency_key character varying(255) NOT NULL,
    memo character varying(255) NOT NULL,
    source_account_id character varying(255) NOT NULL,
    status character varying(20) NOT NULL,
    counterparty_ifsc character varying(20),
    destination_account_id character varying(255),
    CONSTRAINT transfers_status_check CHECK (((status)::text = ANY ((ARRAY['PENDING'::character varying, 'COMPLETED'::character varying, 'FAILED'::character varying])::text[])))
);


--
-- Data for Name: payment_requests; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.payment_requests (id, amount_minor, created_at, currency, from_account, from_ifsc, from_name, idempotency_key, memo, source_account_id, status) FROM stdin;
274a2d37-033e-49e0-99bf-5a2fd11f3e95	2500000	2026-12-14 22:19:52.359838+05:30	INR	RFLO000102B02 • 1001200230034002	RFLO000102B02	Diya Krishnan	0df77387-cc1d-47fc-8194-fc4593256e58	Gadget Purchase	acc_test_01	ACCEPTED
52b39087-041c-4ffe-a0f8-c0b5d1176faa	500000	2026-12-14 23:29:39.447645+05:30	INR	RFLO000101A01 • 1001200230034001	RFLO000101A01	Aarav Sharma	ca70601c-6b54-42c4-afc6-e82df93ffadd	Test Transfer Request	acc_test_02	ACCEPTED
\.


--
-- Data for Name: transfer_transactions; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.transfer_transactions (id, account_number, card_id, tx_channel, occurred_at, counterparty, counterparty_account, counterparty_ifsc, description, direction, debit_account, credit_account, amount_minor, running_balance_minor, currency, status) FROM stdin;
TX-90411	1001200230034001	\N	USER_TRANSFER	2026-11-18 15:55:00+05:30	Diya Krishnan	1001200230034002	RFLO000102B02	Inter-user settlement to Diya	DEBIT	2010 Accounts Payable	1010 Cash Clearing	-450000	25000000	INR	COMPLETED
TX-90402	1001200230034001	crd_8821	CARD_SPEND	2026-11-15 19:40:00+05:30	AWS India Cloud Services	9900110022003301	RFLO000901C01	Corporate card AWS infra charge	DEBIT	5020 Cloud & SaaS	1010 Cash Clearing	-285000	25450000	INR	COMPLETED
TX-90388	1001200230034001	\N	EXTERNAL_SETTLEMENT	2026-11-12 22:10:00+05:30	Apex Enterprise Client	9900110022003302	RFLO000902C02	Client invoice #INV-774 receipt	CREDIT	1010 Cash Clearing	4010 Operating Revenue	1200000	25735000	INR	COMPLETED
TX-90415	1001200230034002	\N	USER_TRANSFER	2026-11-18 15:55:05+05:30	Aarav Sharma	1001200230034001	RFLO000101A01	Incoming settlement from Aarav	CREDIT	1010 Cash Clearing	4010 Client Settlements	450000	18500000	INR	COMPLETED
TX-90395	1001200230034002	crd_5512	CARD_SPEND	2026-11-14 17:20:00+05:30	Metro Office Supplies	9900110022003303	RFLO000903C03	Operations card office consumables	DEBIT	5040 Facilities	1010 Cash Clearing	-164000	18050000	INR	COMPLETED
TX-90350	1001200230034003	\N	USER_TRANSFER	2026-11-12 22:10:05+05:30	Aarav Sharma	1001200230034001	RFLO000101A01	Treasury transfer to Aarav	DEBIT	2010 Accounts Payable	1010 Cash Clearing	-1200000	32000000	INR	COMPLETED
TX-90321	1001200230034003	crd_7739	CARD_SPEND	2026-11-09 22:35:00+05:30	Corporate Travel Desk	9900110022003304	RFLO000904C04	Treasury card flight booking	DEBIT	5060 Travel & Ops	1010 Cash Clearing	-340000	33200000	INR	COMPLETED
TX-90310	1001200230034004	\N	USER_TRANSFER	2026-11-10 14:45:00+05:30	Diya Krishnan	1001200230034002	RFLO000102B02	Transfer from Diya	CREDIT	1010 Cash Clearing	4010 Client Settlements	300000	15000000	INR	COMPLETED
TX-90298	1001200230034004	crd_2290	CARD_SPEND	2026-11-07 18:50:00+05:30	Figma & Design Tools	9900110022003305	RFLO000905C05	Virtual card annual seat renewal	DEBIT	5020 Cloud & SaaS	1010 Cash Clearing	-95000	14700000	INR	COMPLETED
TX-9251027	1001200230034001	\N	USER_TRANSFER	2026-12-14 16:26:25.838087+05:30	Diya Krishnan	1001200230034002	RFLO000102B02	Debt Settlement	DEBIT	2010 Accounts Payable	1010 Cash Clearing	-1590000	23410000	INR	COMPLETED
TX-1015336	1001200230034002	\N	USER_TRANSFER	2026-12-14 16:26:25.867089+05:30	Aarav Sharma	1001200230034001	RFLO000101A01	Incoming transfer: Debt Settlement	CREDIT	1010 Cash Clearing	4010 Client Settlements	1590000	20090000	INR	COMPLETED
TX-7388720	1001200230034003	\N	USER_TRANSFER	2026-12-14 17:52:26.717112+05:30	Diya Krishnan	1001200230034002	RFLO000102B02	Product Purchase	DEBIT	2010 Accounts Payable	1010 Cash Clearing	-1000000	31000000	INR	COMPLETED
TX-8252043	1001200230034002	\N	USER_TRANSFER	2026-12-14 17:52:26.732748+05:30	Rohan Verma	1001200230034003	RFLO000103C03	Incoming transfer: Product Purchase	CREDIT	1010 Cash Clearing	4010 Client Settlements	1000000	21090000	INR	COMPLETED
TX-2087017	1001200230034002	\N	USER_TRANSFER	2026-12-14 20:51:44.836771+05:30	Aarav Sharma	1001200230034001	RFLO000101A01	GST Return	DEBIT	2010 Accounts Payable	1010 Cash Clearing	-2400000	18690000	INR	COMPLETED
TX-2581474	1001200230034001	\N	USER_TRANSFER	2026-12-14 20:51:44.863767+05:30	Diya Krishnan	1001200230034002	RFLO000102B02	Incoming transfer: GST Return	CREDIT	1010 Cash Clearing	4010 Client Settlements	2400000	25810000	INR	COMPLETED
TX-2192431	1001200230034001	\N	USER_TRANSFER	2026-12-14 22:33:44.642196+05:30	Diya Krishnan	1001200230034002	RFLO000102B02	Notification Test Transfer	DEBIT	2010 Accounts Payable	1010 Cash Clearing	-550000	25260000	INR	COMPLETED
\.


--
-- Data for Name: transfers; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.transfers (id, amount_minor, counterparty_account, counterparty_name, created_at, currency, idempotency_key, memo, source_account_id, status, counterparty_ifsc, destination_account_id) FROM stdin;
8c3d1900-7134-48a2-9521-649fef490124	250000	ICIC0000419 • 55091283	Global Logistics Corp	2026-11-27 16:48:47.808828+05:30	INR	test-key-001	Freight settlement	26a87dca-0a72-4a34-857e-7e58aeb514be	COMPLETED	\N	\N
66a90344-b3b2-4f66-b93e-beb8264142aa	600000	AXIS1234 . 992433	Deepa Enterprises	2026-11-27 18:46:34.079052+05:30	INR	d92d62f6-d987-4882-a3eb-6957f99745fc	EB Settlement	26a87dca-0a72-4a34-857e-7e58aeb514be	COMPLETED	\N	\N
3ba43784-ff56-4c09-a617-89c75a36bd54	30000	INFY7070 . 9374105	Infosys Pvt. Ltd.	2026-11-27 19:22:01.656912+05:30	INR	4a8ee60d-39ea-47b6-a660-78422eac918a	Paycheck	26a87dca-0a72-4a34-857e-7e58aeb514be	COMPLETED	\N	\N
52a7b589-69a3-43ae-836a-b4d20326a959	1590000	1001200230034002	Diya Krishnan	2026-12-14 16:26:25.160466+05:30	INR	76d947df-c6fc-4ee7-bd8b-72d6228f0d23	Debt Settlement	acc_test_01	COMPLETED	RFLO000102B02	acc_test_02
b96571ba-b8a3-4cdf-bfcf-790530c2677b	1000000	1001200230034002	Diya Krishnan	2026-12-14 17:52:26.542929+05:30	INR	5903adb3-90eb-4f83-95a2-019e202526f1	Product Purchase	acc_test_03	COMPLETED	RFLO000102B02	acc_test_02
ca5afecf-12ab-47b4-b03f-5cb4524c0e46	2400000	1001200230034001	Aarav Sharma	2026-12-14 20:51:44.517392+05:30	INR	a69da673-d02a-471b-9f57-d007ae65f3f6	GST Return	acc_test_02	COMPLETED	RFLO000101A01	acc_test_01
fe6e9b95-c83a-4fff-87b2-7093d925d2a4	550000	1001200230034002	Diya Krishnan	2026-12-14 22:33:43.98483+05:30	INR	1fdcff6f-f96f-43b1-a435-b536c073d580	Notification Test Transfer	acc_test_01	COMPLETED	RFLO000102B02	\N
\.


--
-- Name: payment_requests payment_requests_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payment_requests
    ADD CONSTRAINT payment_requests_pkey PRIMARY KEY (id);


--
-- Name: transfer_transactions transfer_transactions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.transfer_transactions
    ADD CONSTRAINT transfer_transactions_pkey PRIMARY KEY (id);


--
-- Name: transfers transfers_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.transfers
    ADD CONSTRAINT transfers_pkey PRIMARY KEY (id);


--
-- Name: transfers uk_transfers_idempotency_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.transfers
    ADD CONSTRAINT uk_transfers_idempotency_key UNIQUE (idempotency_key);


--
-- Name: payment_requests ukgosdl4antcwlc7eloqhembxcm; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payment_requests
    ADD CONSTRAINT ukgosdl4antcwlc7eloqhembxcm UNIQUE (idempotency_key);


--
-- Name: idx_transfer_tx_account_time; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_transfer_tx_account_time ON public.transfer_transactions USING btree (account_number, occurred_at DESC);


--
-- PostgreSQL database dump complete
--

\unrestrict 5WopGmSIPcKef8r35PdMMU6bdEz2xQfcGR4X2BUH6eA4dSGPuduffN8FGViRwwj

