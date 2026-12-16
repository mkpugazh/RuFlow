--
-- PostgreSQL database dump
--

\restrict lWmftKRp1sb3wwmagnC93HO58uJXp2d6CP6Apk0yi7uq1fHVbgnXeAWdRXcLhUD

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

DROP INDEX IF EXISTS public.idx_cards_account_number;
ALTER TABLE IF EXISTS ONLY public.cards DROP CONSTRAINT IF EXISTS cards_pkey;
DROP TABLE IF EXISTS public.cards;
SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: cards; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.cards (
    id character varying(32) NOT NULL,
    account_number character(16) NOT NULL,
    label character varying(100) NOT NULL,
    holder_name character varying(120) NOT NULL,
    last4 character(4) NOT NULL,
    expiry character varying(5) NOT NULL,
    cvv character varying(4) NOT NULL,
    network character varying(20) DEFAULT 'VISA'::character varying NOT NULL,
    card_type character varying(16) NOT NULL,
    frozen boolean DEFAULT false NOT NULL,
    online_enabled boolean DEFAULT true NOT NULL,
    international_enabled boolean DEFAULT false NOT NULL,
    contactless_enabled boolean DEFAULT true NOT NULL,
    per_tx_limit_minor bigint NOT NULL,
    monthly_limit_minor bigint NOT NULL,
    monthly_spent_minor bigint DEFAULT 0 NOT NULL,
    currency character varying(3) DEFAULT 'INR'::character varying NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT cards_account_number_check CHECK ((account_number ~ '^[0-9]{16}$'::text)),
    CONSTRAINT cards_card_type_check CHECK (((card_type)::text = ANY ((ARRAY['PHYSICAL'::character varying, 'VIRTUAL'::character varying])::text[]))),
    CONSTRAINT cards_last4_check CHECK ((last4 ~ '^[0-9]{4}$'::text))
);


--
-- Data for Name: cards; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.cards (id, account_number, label, holder_name, last4, expiry, cvv, network, card_type, frozen, online_enabled, international_enabled, contactless_enabled, per_tx_limit_minor, monthly_limit_minor, monthly_spent_minor, currency, created_at) FROM stdin;
crd_8821	1001200230034001	Aarav Corporate Card	AARAV SHARMA	8821	08/29	419	VISA	PHYSICAL	f	t	f	t	500000	3500000	1425000	INR	2026-11-27 20:01:22.998657+05:30
crd_1044	1001200230034001	Aarav Cloud Virtual	AARAV SHARMA	1044	11/28	882	VISA	VIRTUAL	t	t	t	f	150000	800000	210000	INR	2026-11-27 20:01:22.998657+05:30
crd_7739	1001200230034003	Rohan Treasury Card	ROHAN VERMA	7739	09/30	614	VISA	PHYSICAL	f	t	f	t	750000	4000000	1180000	INR	2026-11-27 20:01:22.998657+05:30
crd_2290	1001200230034004	Ananya Vendor Virtual	ANANYA IYER	2290	02/29	528	VISA	VIRTUAL	f	t	f	f	200000	1200000	460000	INR	2026-11-27 20:01:22.998657+05:30
crd_5512	1001200230034002	Diya Operations Card	DIYA KRISHNAN	5512	05/29	307	VISA	PHYSICAL	f	t	t	t	300000	2500000	920000	INR	2026-11-27 20:01:22.998657+05:30
\.


--
-- Name: cards cards_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.cards
    ADD CONSTRAINT cards_pkey PRIMARY KEY (id);


--
-- Name: idx_cards_account_number; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_cards_account_number ON public.cards USING btree (account_number);


--
-- PostgreSQL database dump complete
--

\unrestrict lWmftKRp1sb3wwmagnC93HO58uJXp2d6CP6Apk0yi7uq1fHVbgnXeAWdRXcLhUD

