--
-- PostgreSQL database dump
--

\restrict Hp6fHLELfNlrqj6FqC3W57YLxhxNu4fiwnfyvnqIpgPhM97Fj0ZbBtBLDYYKRuz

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

ALTER TABLE IF EXISTS ONLY public.ledger_entries DROP CONSTRAINT IF EXISTS ledger_entries_pkey;
ALTER TABLE IF EXISTS ONLY public.accounts DROP CONSTRAINT IF EXISTS accounts_pkey;
ALTER TABLE IF EXISTS ONLY public.account_users DROP CONSTRAINT IF EXISTS account_users_pkey;
ALTER TABLE IF EXISTS ONLY public.account_users DROP CONSTRAINT IF EXISTS account_users_email_key;
ALTER TABLE IF EXISTS ONLY public.account_users DROP CONSTRAINT IF EXISTS account_users_account_number_key;
ALTER TABLE IF EXISTS ONLY public.account_users DROP CONSTRAINT IF EXISTS account_users_account_id_key;
ALTER TABLE IF EXISTS public.account_users ALTER COLUMN id DROP DEFAULT;
DROP TABLE IF EXISTS public.ledger_entries;
DROP TABLE IF EXISTS public.accounts;
DROP SEQUENCE IF EXISTS public.account_users_id_seq;
DROP TABLE IF EXISTS public.account_users;
SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: account_users; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.account_users (
    id bigint NOT NULL,
    account_id character varying(64) NOT NULL,
    full_name character varying(120) NOT NULL,
    email character varying(160) NOT NULL,
    role character varying(32) DEFAULT 'MEMBER'::character varying NOT NULL,
    account_number character(16) NOT NULL,
    ifsc_code character varying(13) NOT NULL,
    account_type character varying(32) DEFAULT 'OPERATING'::character varying NOT NULL,
    status character varying(20) DEFAULT 'ACTIVE'::character varying NOT NULL,
    currency character varying(3) DEFAULT 'INR'::character varying NOT NULL,
    available_minor bigint DEFAULT 10000000 NOT NULL,
    pending_holds_minor bigint DEFAULT 0 NOT NULL,
    monthly_inflow_minor bigint DEFAULT 0 NOT NULL,
    monthly_outflow_minor bigint DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT chk_acc_num_16 CHECK ((account_number ~ '^[0-9]{16}$'::text)),
    CONSTRAINT chk_ifsc_rflow CHECK (((ifsc_code)::text ~ '^RFLO000[A-Z0-9]{6}$'::text))
);


--
-- Name: account_users_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.account_users_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: account_users_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.account_users_id_seq OWNED BY public.account_users.id;


--
-- Name: accounts; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.accounts (
    id character varying(255) NOT NULL,
    available_balance_minor bigint NOT NULL,
    created_at timestamp(6) with time zone NOT NULL,
    currency character varying(3) NOT NULL,
    owner_name character varying(255) NOT NULL,
    status character varying(255) NOT NULL
);


--
-- Name: ledger_entries; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.ledger_entries (
    id character varying(255) NOT NULL,
    account_id character varying(255) NOT NULL,
    amount_minor bigint NOT NULL,
    counterparty character varying(255) NOT NULL,
    created_at timestamp(6) with time zone NOT NULL,
    credit_account character varying(255) NOT NULL,
    currency character varying(3) NOT NULL,
    debit_account character varying(255) NOT NULL,
    description character varying(255) NOT NULL,
    direction character varying(10) NOT NULL,
    running_balance_minor bigint NOT NULL,
    CONSTRAINT ledger_entries_direction_check CHECK (((direction)::text = ANY ((ARRAY['DEBIT'::character varying, 'CREDIT'::character varying])::text[])))
);


--
-- Name: account_users id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.account_users ALTER COLUMN id SET DEFAULT nextval('public.account_users_id_seq'::regclass);


--
-- Data for Name: account_users; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.account_users (id, account_id, full_name, email, role, account_number, ifsc_code, account_type, status, currency, available_minor, pending_holds_minor, monthly_inflow_minor, monthly_outflow_minor, created_at) FROM stdin;
4	acc_test_04	Ananya Iyer	ananya.iyer@ruflow.test	MEMBER	1001200230034004	RFLO000104D04	OPERATING	ACTIVE	INR	15000000	25000	3900000	1400000	2026-11-27 19:56:56.921772+05:30
3	acc_test_03	Rohan Verma	rohan.verma@ruflow.test	OPERATOR	1001200230034003	RFLO000103C03	TREASURY	ACTIVE	INR	31000000	0	7500000	2950000	2026-11-27 19:56:56.921772+05:30
2	acc_test_02	Diya Krishnan	diya.krishnan@ruflow.test	ADMIN	1001200230034002	RFLO000102B02	OPERATING	ACTIVE	INR	18690000	50000	7390000	4500000	2026-11-27 19:56:56.921772+05:30
1	acc_test_01	Aarav Sharma	aarav.sharma@ruflow.test	OWNER	1001200230034001	RFLO000101A01	OPERATING	ACTIVE	INR	25260000	125000	8600000	5290000	2026-11-27 19:56:56.921772+05:30
\.


--
-- Data for Name: accounts; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.accounts (id, available_balance_minor, created_at, currency, owner_name, status) FROM stdin;
26a87dca-0a72-4a34-857e-7e58aeb514be	120000	2026-11-27 16:05:56.358554+05:30	INR	RuFlow Operating	ACTIVE
\.


--
-- Data for Name: ledger_entries; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.ledger_entries (id, account_id, amount_minor, counterparty, created_at, credit_account, currency, debit_account, description, direction, running_balance_minor) FROM stdin;
11aadb8e-b5f0-42e8-974a-a99bbc50f65e	26a87dca-0a72-4a34-857e-7e58aeb514be	250000	Global Logistics Corp	2026-11-27 16:48:47.75576+05:30	1010 Cash Clearing	INR	2010 Accounts Payable	Freight settlement (ICIC0000419 • 55091283)	DEBIT	750000
4aa3d80a-caf1-4a5d-b3e6-0ec743e7cb1a	26a87dca-0a72-4a34-857e-7e58aeb514be	600000	Deepa Enterprises	2026-11-27 18:46:34.05253+05:30	1010 Cash Clearing	INR	2010 Accounts Payable	EB Settlement (AXIS1234 . 992433)	DEBIT	150000
218b0b1f-892e-4636-83ae-52821bc51417	26a87dca-0a72-4a34-857e-7e58aeb514be	30000	Infosys Pvt. Ltd.	2026-11-27 19:22:01.639911+05:30	1010 Cash Clearing	INR	2010 Accounts Payable	Paycheck (INFY7070 . 9374105)	DEBIT	120000
16b6821f-ccb3-4f26-9cfd-52aa5351551d	acc_test_01	1590000	Diya Krishnan	2026-12-14 16:26:25.661441+05:30	1020 Treasury Clearing	INR	2010 Accounts Payable	Debt Settlement (1001200230034002)	DEBIT	23410000
9e27ff73-70f8-4029-b021-68d95798ea1d	acc_test_02	1590000	Aarav Sharma	2026-12-14 16:26:25.802202+05:30	4010 Client Settlements	INR	1010 Cash Clearing	Incoming settlement: Debt Settlement	CREDIT	20090000
403fbe31-15f0-485c-a906-20f6ea577d5f	acc_test_03	1000000	Diya Krishnan	2026-12-14 17:52:26.646278+05:30	1020 Treasury Clearing	INR	2010 Accounts Payable	Product Purchase (1001200230034002)	DEBIT	31000000
f6905c86-5c66-435d-96c2-6c22560b47ba	acc_test_02	1000000	Rohan Verma	2026-12-14 17:52:26.702123+05:30	4010 Client Settlements	INR	1010 Cash Clearing	Incoming settlement: Product Purchase	CREDIT	21090000
9f5ef655-1d84-45e9-858d-ad1155bf9f05	acc_test_02	2400000	Aarav Sharma	2026-12-14 20:51:44.69264+05:30	1020 Treasury Clearing	INR	2010 Accounts Payable	GST Return (1001200230034001)	DEBIT	18690000
e3755c8f-5293-4f1d-8604-2af4c6cf58f0	acc_test_01	2400000	Diya Krishnan	2026-12-14 20:51:44.791235+05:30	4010 Client Settlements	INR	1010 Cash Clearing	Incoming settlement: GST Return	CREDIT	25810000
90771002-d40e-47cd-8e4b-0ca5ee6804d0	acc_test_01	550000	Diya Krishnan	2026-12-14 22:33:44.474201+05:30	1010 Cash Clearing	INR	2010 Accounts Payable	Notification Test Transfer (1001200230034002)	DEBIT	25260000
\.


--
-- Name: account_users_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.account_users_id_seq', 8, true);


--
-- Name: account_users account_users_account_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.account_users
    ADD CONSTRAINT account_users_account_id_key UNIQUE (account_id);


--
-- Name: account_users account_users_account_number_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.account_users
    ADD CONSTRAINT account_users_account_number_key UNIQUE (account_number);


--
-- Name: account_users account_users_email_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.account_users
    ADD CONSTRAINT account_users_email_key UNIQUE (email);


--
-- Name: account_users account_users_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.account_users
    ADD CONSTRAINT account_users_pkey PRIMARY KEY (id);


--
-- Name: accounts accounts_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.accounts
    ADD CONSTRAINT accounts_pkey PRIMARY KEY (id);


--
-- Name: ledger_entries ledger_entries_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ledger_entries
    ADD CONSTRAINT ledger_entries_pkey PRIMARY KEY (id);


--
-- PostgreSQL database dump complete
--

\unrestrict Hp6fHLELfNlrqj6FqC3W57YLxhxNu4fiwnfyvnqIpgPhM97Fj0ZbBtBLDYYKRuz

