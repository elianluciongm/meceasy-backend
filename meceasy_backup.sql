--
-- PostgreSQL database dump
--

-- Dumped from database version 17.4
-- Dumped by pg_dump version 17.4

-- Started on 2026-09-19 16:06:03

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

SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- TOC entry 217 (class 1259 OID 30039)
-- Name: cliente; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.cliente (
    id integer NOT NULL,
    nome character varying(150) NOT NULL,
    cpf_cnpj character varying(18) NOT NULL,
    email character varying(150) NOT NULL,
    telefone character varying(20) NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP
);


ALTER TABLE public.cliente OWNER TO postgres;

--
-- TOC entry 218 (class 1259 OID 30044)
-- Name: cliente_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.cliente_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.cliente_id_seq OWNER TO postgres;

--
-- TOC entry 4976 (class 0 OID 0)
-- Dependencies: 218
-- Name: cliente_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.cliente_id_seq OWNED BY public.cliente.id;


--
-- TOC entry 219 (class 1259 OID 30045)
-- Name: foto_vistoria; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.foto_vistoria (
    id integer NOT NULL,
    caminho_arquivo character varying(255) NOT NULL,
    ordem_servico_id integer NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP
);


ALTER TABLE public.foto_vistoria OWNER TO postgres;

--
-- TOC entry 220 (class 1259 OID 30050)
-- Name: foto_vistoria_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.foto_vistoria_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.foto_vistoria_id_seq OWNER TO postgres;

--
-- TOC entry 4977 (class 0 OID 0)
-- Dependencies: 220
-- Name: foto_vistoria_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.foto_vistoria_id_seq OWNED BY public.foto_vistoria.id;


--
-- TOC entry 238 (class 1259 OID 30214)
-- Name: log_os; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.log_os (
    id integer NOT NULL,
    ordem_servico_id integer NOT NULL,
    usuario_id integer,
    acao text NOT NULL,
    data timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.log_os OWNER TO postgres;

--
-- TOC entry 237 (class 1259 OID 30213)
-- Name: log_os_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.log_os_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.log_os_id_seq OWNER TO postgres;

--
-- TOC entry 4978 (class 0 OID 0)
-- Dependencies: 237
-- Name: log_os_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.log_os_id_seq OWNED BY public.log_os.id;


--
-- TOC entry 240 (class 1259 OID 30234)
-- Name: log_peca; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.log_peca (
    id integer NOT NULL,
    peca_id integer NOT NULL,
    usuario_id integer,
    ordem_servico_id integer,
    tipo character varying(20) NOT NULL,
    quantidade integer NOT NULL,
    data timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT log_peca_quantidade_check CHECK ((quantidade > 0)),
    CONSTRAINT log_peca_tipo_check CHECK (((tipo)::text = ANY ((ARRAY['ENTRADA'::character varying, 'SAIDA'::character varying])::text[])))
);


ALTER TABLE public.log_peca OWNER TO postgres;

--
-- TOC entry 239 (class 1259 OID 30233)
-- Name: log_peca_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.log_peca_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.log_peca_id_seq OWNER TO postgres;

--
-- TOC entry 4979 (class 0 OID 0)
-- Dependencies: 239
-- Name: log_peca_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.log_peca_id_seq OWNED BY public.log_peca.id;


--
-- TOC entry 221 (class 1259 OID 30051)
-- Name: ordem_servico; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.ordem_servico (
    id integer NOT NULL,
    cliente_id integer NOT NULL,
    veiculo_id integer NOT NULL,
    usuario_id integer NOT NULL,
    solicitado text NOT NULL,
    observacoes text,
    conclusao text,
    status character varying(50) NOT NULL,
    valor_total numeric(10,2) DEFAULT 0.00,
    orcamento_pdf character varying(255),
    data_criacao timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    data_conclusao timestamp without time zone,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    status_orcamento character varying(20) DEFAULT 'PENDENTE'::character varying NOT NULL,
    data_resposta_orcamento timestamp without time zone,
    observacao_cliente text,
    motivo_cancelamento text,
    CONSTRAINT ordem_servico_status_check CHECK (((status)::text = ANY ((ARRAY['PENDENTE'::character varying, 'ABERTA'::character varying, 'EM_ANDAMENTO'::character varying, 'CONCLUIDA'::character varying, 'ENCERRADA'::character varying, 'CANCELADA'::character varying])::text[]))),
    CONSTRAINT ordem_servico_status_orcamento_check CHECK (((status_orcamento)::text = ANY (ARRAY[('PENDENTE'::character varying)::text, ('APROVADO'::character varying)::text, ('REPROVADO'::character varying)::text])))
);


ALTER TABLE public.ordem_servico OWNER TO postgres;

--
-- TOC entry 222 (class 1259 OID 30062)
-- Name: ordem_servico_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.ordem_servico_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.ordem_servico_id_seq OWNER TO postgres;

--
-- TOC entry 4980 (class 0 OID 0)
-- Dependencies: 222
-- Name: ordem_servico_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.ordem_servico_id_seq OWNED BY public.ordem_servico.id;


--
-- TOC entry 223 (class 1259 OID 30063)
-- Name: peca; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.peca (
    id integer NOT NULL,
    nome character varying(150) NOT NULL,
    quantidade integer DEFAULT 0 NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP
);


ALTER TABLE public.peca OWNER TO postgres;

--
-- TOC entry 234 (class 1259 OID 30167)
-- Name: peca_os; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.peca_os (
    id integer NOT NULL,
    ordem_servico_id integer NOT NULL,
    peca_id integer NOT NULL,
    quantidade integer NOT NULL,
    valor_unitario numeric(10,2) DEFAULT 0.00 NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT peca_os_quantidade_check CHECK ((quantidade > 0)),
    CONSTRAINT peca_os_valor_unitario_check CHECK ((valor_unitario >= (0)::numeric))
);


ALTER TABLE public.peca_os OWNER TO postgres;

--
-- TOC entry 233 (class 1259 OID 30166)
-- Name: peca_os_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.peca_os_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.peca_os_id_seq OWNER TO postgres;

--
-- TOC entry 4981 (class 0 OID 0)
-- Dependencies: 233
-- Name: peca_os_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.peca_os_id_seq OWNED BY public.peca_os.id;


--
-- TOC entry 224 (class 1259 OID 30069)
-- Name: pecas_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.pecas_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.pecas_id_seq OWNER TO postgres;

--
-- TOC entry 4982 (class 0 OID 0)
-- Dependencies: 224
-- Name: pecas_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.pecas_id_seq OWNED BY public.peca.id;


--
-- TOC entry 232 (class 1259 OID 30154)
-- Name: servico; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.servico (
    id integer NOT NULL,
    descricao text NOT NULL,
    valor_base numeric(10,2) DEFAULT 0.00 NOT NULL,
    tempo_estimado character varying(100),
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT servico_valor_base_check CHECK ((valor_base >= (0)::numeric))
);


ALTER TABLE public.servico OWNER TO postgres;

--
-- TOC entry 231 (class 1259 OID 30153)
-- Name: servico_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.servico_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.servico_id_seq OWNER TO postgres;

--
-- TOC entry 4983 (class 0 OID 0)
-- Dependencies: 231
-- Name: servico_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.servico_id_seq OWNED BY public.servico.id;


--
-- TOC entry 236 (class 1259 OID 30191)
-- Name: servico_os; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.servico_os (
    id integer NOT NULL,
    ordem_servico_id integer NOT NULL,
    servico_id integer NOT NULL,
    valor_servico numeric(10,2) DEFAULT 0.00 NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT servico_os_valor_servico_check CHECK ((valor_servico >= (0)::numeric))
);


ALTER TABLE public.servico_os OWNER TO postgres;

--
-- TOC entry 235 (class 1259 OID 30190)
-- Name: servico_os_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.servico_os_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.servico_os_id_seq OWNER TO postgres;

--
-- TOC entry 4984 (class 0 OID 0)
-- Dependencies: 235
-- Name: servico_os_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.servico_os_id_seq OWNED BY public.servico_os.id;


--
-- TOC entry 225 (class 1259 OID 30070)
-- Name: usuario; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.usuario (
    id integer NOT NULL,
    nome character varying(150) NOT NULL,
    usuario character varying(100) NOT NULL,
    senha character varying(255) NOT NULL,
    perfil character varying(30) NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT usuario_perfil_check CHECK (((perfil)::text = ANY ((ARRAY['ADMINISTRADOR'::character varying, 'GERENTE'::character varying, 'MECANICO'::character varying])::text[])))
);


ALTER TABLE public.usuario OWNER TO postgres;

--
-- TOC entry 226 (class 1259 OID 30077)
-- Name: usuario_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.usuario_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.usuario_id_seq OWNER TO postgres;

--
-- TOC entry 4985 (class 0 OID 0)
-- Dependencies: 226
-- Name: usuario_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.usuario_id_seq OWNED BY public.usuario.id;


--
-- TOC entry 227 (class 1259 OID 30078)
-- Name: veiculo; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.veiculo (
    id integer NOT NULL,
    placa character varying(10) NOT NULL,
    modelo character varying(100) NOT NULL,
    observacoes text,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP
);


ALTER TABLE public.veiculo OWNER TO postgres;

--
-- TOC entry 228 (class 1259 OID 30085)
-- Name: veiculo_cliente; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.veiculo_cliente (
    id integer NOT NULL,
    cliente_id integer NOT NULL,
    veiculo_id integer NOT NULL,
    data_inicio date NOT NULL,
    data_fim date,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP
);


ALTER TABLE public.veiculo_cliente OWNER TO postgres;

--
-- TOC entry 229 (class 1259 OID 30090)
-- Name: veiculo_cliente_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.veiculo_cliente_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.veiculo_cliente_id_seq OWNER TO postgres;

--
-- TOC entry 4986 (class 0 OID 0)
-- Dependencies: 229
-- Name: veiculo_cliente_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.veiculo_cliente_id_seq OWNED BY public.veiculo_cliente.id;


--
-- TOC entry 230 (class 1259 OID 30091)
-- Name: veiculo_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.veiculo_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.veiculo_id_seq OWNER TO postgres;

--
-- TOC entry 4987 (class 0 OID 0)
-- Dependencies: 230
-- Name: veiculo_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.veiculo_id_seq OWNED BY public.veiculo.id;


--
-- TOC entry 4696 (class 2604 OID 30092)
-- Name: cliente id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.cliente ALTER COLUMN id SET DEFAULT nextval('public.cliente_id_seq'::regclass);


--
-- TOC entry 4699 (class 2604 OID 30093)
-- Name: foto_vistoria id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.foto_vistoria ALTER COLUMN id SET DEFAULT nextval('public.foto_vistoria_id_seq'::regclass);


--
-- TOC entry 4733 (class 2604 OID 30217)
-- Name: log_os id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.log_os ALTER COLUMN id SET DEFAULT nextval('public.log_os_id_seq'::regclass);


--
-- TOC entry 4735 (class 2604 OID 30237)
-- Name: log_peca id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.log_peca ALTER COLUMN id SET DEFAULT nextval('public.log_peca_id_seq'::regclass);


--
-- TOC entry 4702 (class 2604 OID 30094)
-- Name: ordem_servico id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.ordem_servico ALTER COLUMN id SET DEFAULT nextval('public.ordem_servico_id_seq'::regclass);


--
-- TOC entry 4708 (class 2604 OID 30095)
-- Name: peca id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.peca ALTER COLUMN id SET DEFAULT nextval('public.pecas_id_seq'::regclass);


--
-- TOC entry 4725 (class 2604 OID 30170)
-- Name: peca_os id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.peca_os ALTER COLUMN id SET DEFAULT nextval('public.peca_os_id_seq'::regclass);


--
-- TOC entry 4721 (class 2604 OID 30157)
-- Name: servico id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.servico ALTER COLUMN id SET DEFAULT nextval('public.servico_id_seq'::regclass);


--
-- TOC entry 4729 (class 2604 OID 30194)
-- Name: servico_os id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.servico_os ALTER COLUMN id SET DEFAULT nextval('public.servico_os_id_seq'::regclass);


--
-- TOC entry 4712 (class 2604 OID 30096)
-- Name: usuario id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.usuario ALTER COLUMN id SET DEFAULT nextval('public.usuario_id_seq'::regclass);


--
-- TOC entry 4715 (class 2604 OID 30097)
-- Name: veiculo id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.veiculo ALTER COLUMN id SET DEFAULT nextval('public.veiculo_id_seq'::regclass);


--
-- TOC entry 4718 (class 2604 OID 30098)
-- Name: veiculo_cliente id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.veiculo_cliente ALTER COLUMN id SET DEFAULT nextval('public.veiculo_cliente_id_seq'::regclass);


--
-- TOC entry 4947 (class 0 OID 30039)
-- Dependencies: 217
-- Data for Name: cliente; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.cliente (id, nome, cpf_cnpj, email, telefone, created_at, updated_at) FROM stdin;
7	Elian Lucion	032621270199	elianakzera@gmail.comm	549962680055	2026-07-16 18:32:55.538	2026-08-24 17:00:22.984
8	Arthur Buriol	04760968040	arthur.bcontas@gmail.com	54996121678	2026-08-24 18:00:49.456	2026-08-24 18:00:49.456
\.


--
-- TOC entry 4949 (class 0 OID 30045)
-- Dependencies: 219
-- Data for Name: foto_vistoria; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.foto_vistoria (id, caminho_arquivo, ordem_servico_id, created_at, updated_at) FROM stdin;
3	/uploads/vistorias/1784229841890-134854009.jpg	9	2026-07-16 19:24:01.937	2026-07-16 19:24:01.937
4	/uploads/vistorias/1784229841898-129173160.jpg	9	2026-07-16 19:24:01.948	2026-07-16 19:24:01.948
5	/uploads/vistorias/1784229841895-10949827.jpg	9	2026-07-16 19:24:01.962	2026-07-16 19:24:01.962
\.


--
-- TOC entry 4968 (class 0 OID 30214)
-- Dependencies: 238
-- Data for Name: log_os; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.log_os (id, ordem_servico_id, usuario_id, acao, data) FROM stdin;
1	10	1	ORDEM DE SERVIÇO CRIADA.	2026-08-24 18:01:49.212
2	9	1	STATUS ALTERADO: EM_ANDAMENTO → CONCLUIDA.	2026-08-24 18:20:22.878
3	9	1	STATUS ALTERADO: CONCLUIDA → ENCERRADA.	2026-08-27 23:13:10.86
\.


--
-- TOC entry 4970 (class 0 OID 30234)
-- Dependencies: 240
-- Data for Name: log_peca; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.log_peca (id, peca_id, usuario_id, ordem_servico_id, tipo, quantidade, data) FROM stdin;
1	6	1	\N	ENTRADA	5	2026-08-24 17:57:12.342
2	5	1	\N	ENTRADA	23	2026-08-24 17:57:43.113
3	5	1	\N	SAIDA	2	2026-08-24 17:57:48.751
4	5	5	\N	SAIDA	21	2026-08-24 17:58:21.714
5	5	5	\N	ENTRADA	11	2026-08-24 17:58:25.961
\.


--
-- TOC entry 4951 (class 0 OID 30051)
-- Dependencies: 221
-- Data for Name: ordem_servico; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.ordem_servico (id, cliente_id, veiculo_id, usuario_id, solicitado, observacoes, conclusao, status, valor_total, orcamento_pdf, data_criacao, data_conclusao, created_at, updated_at, status_orcamento, data_resposta_orcamento, observacao_cliente, motivo_cancelamento) FROM stdin;
10	8	9	1	Problemas na embreagem	\N	\N	PENDENTE	0.00	\N	2026-08-24 18:01:49.21	\N	2026-08-24 18:01:49.211	2026-08-24 18:01:49.217	PENDENTE	\N	\N	\N
9	7	8	1	ewe	ewe	ew	ENCERRADA	0.00	\N	2026-07-16 19:24:01.799	2026-08-24 18:20:22.874	2026-07-16 19:24:01.8	2026-08-27 23:13:10.851	APROVADO	2026-07-16 19:29:01.231	\N	\N
\.


--
-- TOC entry 4953 (class 0 OID 30063)
-- Dependencies: 223
-- Data for Name: peca; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.peca (id, nome, quantidade, created_at, updated_at) FROM stdin;
6	TCC2	5	2026-08-24 17:57:12.341	2026-08-24 17:57:12.341
5	Pastilha de Freio 	15	2026-07-16 18:38:00.769	2026-08-24 17:58:25.961
\.


--
-- TOC entry 4964 (class 0 OID 30167)
-- Dependencies: 234
-- Data for Name: peca_os; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.peca_os (id, ordem_servico_id, peca_id, quantidade, valor_unitario, created_at, updated_at) FROM stdin;
\.


--
-- TOC entry 4962 (class 0 OID 30154)
-- Dependencies: 232
-- Data for Name: servico; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.servico (id, descricao, valor_base, tempo_estimado, created_at, updated_at) FROM stdin;
1	Mão de Obra Troca de Óleo Corsa	50.00	30 minutos	2026-08-24 17:52:00.911	2026-08-24 17:52:00.911
\.


--
-- TOC entry 4966 (class 0 OID 30191)
-- Dependencies: 236
-- Data for Name: servico_os; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.servico_os (id, ordem_servico_id, servico_id, valor_servico, created_at, updated_at) FROM stdin;
\.


--
-- TOC entry 4955 (class 0 OID 30070)
-- Dependencies: 225
-- Data for Name: usuario; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.usuario (id, nome, usuario, senha, perfil, created_at, updated_at) FROM stdin;
3	Elian Lucion	teste	$2b$10$qpR4YZ/isLUKsADWy0JYjuSVbuNg6wd4UW5FRUVvda3UqVz4BCChu	MECANICO	2026-07-16 18:32:10.261	2026-07-16 18:32:10.261
1	Administrador	admin	$2b$10$qWNzmn/1Xxbu55omr4zfW.sCNzJWSYLddm9RSbLNJ5MD0fmooOVFS	ADMINISTRADOR	2026-07-02 20:00:03.564	2026-08-24 12:47:13.764349
4	GERENTE	GERENTE	$2b$10$WO8Fx1zaaPXOh485HUB23u/Aohr5HMLS.ArVPKoW9UdV92zkw/Tbu	GERENTE	2026-08-24 17:53:47.344	2026-08-24 17:53:47.344
5	Mecanico	Mecanico	$2b$10$ufu/7d4xGo0AodygO038zus7.UcGkvExjkvkfqLGcXZWin6bb0pSm	MECANICO	2026-08-24 17:55:23.034	2026-08-24 17:55:23.034
\.


--
-- TOC entry 4957 (class 0 OID 30078)
-- Dependencies: 227
-- Data for Name: veiculo; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.veiculo (id, placa, modelo, observacoes, created_at, updated_at) FROM stdin;
9	NDY7B50	Corsa 1.4 Premium	Prata, ano 2008	2026-08-24 18:01:19.765	2026-08-24 18:01:19.765
8	GXT-4434	Fiat Palio 1.4	Problema na Homo cinética..\n	2026-07-16 18:33:21.519	2026-08-24 18:14:52.277
\.


--
-- TOC entry 4958 (class 0 OID 30085)
-- Dependencies: 228
-- Data for Name: veiculo_cliente; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.veiculo_cliente (id, cliente_id, veiculo_id, data_inicio, data_fim, created_at, updated_at) FROM stdin;
4	7	8	2026-08-24	\N	2026-07-16 18:33:21.548	2026-08-24 16:41:23.483
5	8	9	2026-08-24	\N	2026-08-24 18:01:19.785	2026-08-24 18:01:19.785
\.


--
-- TOC entry 4988 (class 0 OID 0)
-- Dependencies: 218
-- Name: cliente_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.cliente_id_seq', 8, true);


--
-- TOC entry 4989 (class 0 OID 0)
-- Dependencies: 220
-- Name: foto_vistoria_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.foto_vistoria_id_seq', 5, true);


--
-- TOC entry 4990 (class 0 OID 0)
-- Dependencies: 237
-- Name: log_os_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.log_os_id_seq', 3, true);


--
-- TOC entry 4991 (class 0 OID 0)
-- Dependencies: 239
-- Name: log_peca_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.log_peca_id_seq', 5, true);


--
-- TOC entry 4992 (class 0 OID 0)
-- Dependencies: 222
-- Name: ordem_servico_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.ordem_servico_id_seq', 10, true);


--
-- TOC entry 4993 (class 0 OID 0)
-- Dependencies: 233
-- Name: peca_os_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.peca_os_id_seq', 1, false);


--
-- TOC entry 4994 (class 0 OID 0)
-- Dependencies: 224
-- Name: pecas_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.pecas_id_seq', 6, true);


--
-- TOC entry 4995 (class 0 OID 0)
-- Dependencies: 231
-- Name: servico_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.servico_id_seq', 1, true);


--
-- TOC entry 4996 (class 0 OID 0)
-- Dependencies: 235
-- Name: servico_os_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.servico_os_id_seq', 1, false);


--
-- TOC entry 4997 (class 0 OID 0)
-- Dependencies: 226
-- Name: usuario_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.usuario_id_seq', 5, true);


--
-- TOC entry 4998 (class 0 OID 0)
-- Dependencies: 229
-- Name: veiculo_cliente_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.veiculo_cliente_id_seq', 5, true);


--
-- TOC entry 4999 (class 0 OID 0)
-- Dependencies: 230
-- Name: veiculo_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.veiculo_id_seq', 9, true);


--
-- TOC entry 4747 (class 2606 OID 30100)
-- Name: cliente cliente_cpf_cnpj_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.cliente
    ADD CONSTRAINT cliente_cpf_cnpj_key UNIQUE (cpf_cnpj);


--
-- TOC entry 4749 (class 2606 OID 30102)
-- Name: cliente cliente_email_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.cliente
    ADD CONSTRAINT cliente_email_key UNIQUE (email);


--
-- TOC entry 4751 (class 2606 OID 30104)
-- Name: cliente cliente_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.cliente
    ADD CONSTRAINT cliente_pkey PRIMARY KEY (id);


--
-- TOC entry 4753 (class 2606 OID 30106)
-- Name: foto_vistoria foto_vistoria_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.foto_vistoria
    ADD CONSTRAINT foto_vistoria_pkey PRIMARY KEY (id);


--
-- TOC entry 4782 (class 2606 OID 30222)
-- Name: log_os log_os_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.log_os
    ADD CONSTRAINT log_os_pkey PRIMARY KEY (id);


--
-- TOC entry 4786 (class 2606 OID 30242)
-- Name: log_peca log_peca_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.log_peca
    ADD CONSTRAINT log_peca_pkey PRIMARY KEY (id);


--
-- TOC entry 4755 (class 2606 OID 30108)
-- Name: ordem_servico ordem_servico_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.ordem_servico
    ADD CONSTRAINT ordem_servico_pkey PRIMARY KEY (id);


--
-- TOC entry 4772 (class 2606 OID 30177)
-- Name: peca_os peca_os_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.peca_os
    ADD CONSTRAINT peca_os_pkey PRIMARY KEY (id);


--
-- TOC entry 4757 (class 2606 OID 30110)
-- Name: peca pecas_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.peca
    ADD CONSTRAINT pecas_pkey PRIMARY KEY (id);


--
-- TOC entry 4777 (class 2606 OID 30200)
-- Name: servico_os servico_os_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.servico_os
    ADD CONSTRAINT servico_os_pkey PRIMARY KEY (id);


--
-- TOC entry 4769 (class 2606 OID 30165)
-- Name: servico servico_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.servico
    ADD CONSTRAINT servico_pkey PRIMARY KEY (id);


--
-- TOC entry 4774 (class 2606 OID 30179)
-- Name: peca_os uq_peca_os; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.peca_os
    ADD CONSTRAINT uq_peca_os UNIQUE (ordem_servico_id, peca_id);


--
-- TOC entry 4779 (class 2606 OID 30202)
-- Name: servico_os uq_servico_os; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.servico_os
    ADD CONSTRAINT uq_servico_os UNIQUE (ordem_servico_id, servico_id);


--
-- TOC entry 4759 (class 2606 OID 30112)
-- Name: usuario usuario_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.usuario
    ADD CONSTRAINT usuario_pkey PRIMARY KEY (id);


--
-- TOC entry 4761 (class 2606 OID 30114)
-- Name: usuario usuario_usuario_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.usuario
    ADD CONSTRAINT usuario_usuario_key UNIQUE (usuario);


--
-- TOC entry 4767 (class 2606 OID 30116)
-- Name: veiculo_cliente veiculo_cliente_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.veiculo_cliente
    ADD CONSTRAINT veiculo_cliente_pkey PRIMARY KEY (id);


--
-- TOC entry 4763 (class 2606 OID 30118)
-- Name: veiculo veiculo_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.veiculo
    ADD CONSTRAINT veiculo_pkey PRIMARY KEY (id);


--
-- TOC entry 4765 (class 2606 OID 30120)
-- Name: veiculo veiculo_placa_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.veiculo
    ADD CONSTRAINT veiculo_placa_key UNIQUE (placa);


--
-- TOC entry 4780 (class 1259 OID 30260)
-- Name: idx_log_os_ordem; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_log_os_ordem ON public.log_os USING btree (ordem_servico_id, data DESC);


--
-- TOC entry 4783 (class 1259 OID 30262)
-- Name: idx_log_peca_ordem; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_log_peca_ordem ON public.log_peca USING btree (ordem_servico_id);


--
-- TOC entry 4784 (class 1259 OID 30261)
-- Name: idx_log_peca_peca; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_log_peca_peca ON public.log_peca USING btree (peca_id, data DESC);


--
-- TOC entry 4770 (class 1259 OID 30258)
-- Name: idx_peca_os_ordem; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_peca_os_ordem ON public.peca_os USING btree (ordem_servico_id);


--
-- TOC entry 4775 (class 1259 OID 30259)
-- Name: idx_servico_os_ordem; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_servico_os_ordem ON public.servico_os USING btree (ordem_servico_id);


--
-- TOC entry 4787 (class 2606 OID 30121)
-- Name: foto_vistoria fk_foto_vistoria_ordem_servico; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.foto_vistoria
    ADD CONSTRAINT fk_foto_vistoria_ordem_servico FOREIGN KEY (ordem_servico_id) REFERENCES public.ordem_servico(id) ON DELETE CASCADE;


--
-- TOC entry 4797 (class 2606 OID 30223)
-- Name: log_os fk_log_os_ordem_servico; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.log_os
    ADD CONSTRAINT fk_log_os_ordem_servico FOREIGN KEY (ordem_servico_id) REFERENCES public.ordem_servico(id) ON DELETE CASCADE;


--
-- TOC entry 4798 (class 2606 OID 30228)
-- Name: log_os fk_log_os_usuario; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.log_os
    ADD CONSTRAINT fk_log_os_usuario FOREIGN KEY (usuario_id) REFERENCES public.usuario(id) ON DELETE SET NULL;


--
-- TOC entry 4799 (class 2606 OID 30253)
-- Name: log_peca fk_log_peca_ordem_servico; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.log_peca
    ADD CONSTRAINT fk_log_peca_ordem_servico FOREIGN KEY (ordem_servico_id) REFERENCES public.ordem_servico(id) ON DELETE SET NULL;


--
-- TOC entry 4800 (class 2606 OID 30243)
-- Name: log_peca fk_log_peca_peca; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.log_peca
    ADD CONSTRAINT fk_log_peca_peca FOREIGN KEY (peca_id) REFERENCES public.peca(id) ON DELETE CASCADE;


--
-- TOC entry 4801 (class 2606 OID 30248)
-- Name: log_peca fk_log_peca_usuario; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.log_peca
    ADD CONSTRAINT fk_log_peca_usuario FOREIGN KEY (usuario_id) REFERENCES public.usuario(id) ON DELETE SET NULL;


--
-- TOC entry 4788 (class 2606 OID 30126)
-- Name: ordem_servico fk_ordem_servico_cliente; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.ordem_servico
    ADD CONSTRAINT fk_ordem_servico_cliente FOREIGN KEY (cliente_id) REFERENCES public.cliente(id);


--
-- TOC entry 4789 (class 2606 OID 30131)
-- Name: ordem_servico fk_ordem_servico_usuario; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.ordem_servico
    ADD CONSTRAINT fk_ordem_servico_usuario FOREIGN KEY (usuario_id) REFERENCES public.usuario(id);


--
-- TOC entry 4790 (class 2606 OID 30136)
-- Name: ordem_servico fk_ordem_servico_veiculo; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.ordem_servico
    ADD CONSTRAINT fk_ordem_servico_veiculo FOREIGN KEY (veiculo_id) REFERENCES public.veiculo(id);


--
-- TOC entry 4793 (class 2606 OID 30180)
-- Name: peca_os fk_peca_os_ordem_servico; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.peca_os
    ADD CONSTRAINT fk_peca_os_ordem_servico FOREIGN KEY (ordem_servico_id) REFERENCES public.ordem_servico(id) ON DELETE CASCADE;


--
-- TOC entry 4794 (class 2606 OID 30185)
-- Name: peca_os fk_peca_os_peca; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.peca_os
    ADD CONSTRAINT fk_peca_os_peca FOREIGN KEY (peca_id) REFERENCES public.peca(id) ON DELETE RESTRICT;


--
-- TOC entry 4795 (class 2606 OID 30203)
-- Name: servico_os fk_servico_os_ordem_servico; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.servico_os
    ADD CONSTRAINT fk_servico_os_ordem_servico FOREIGN KEY (ordem_servico_id) REFERENCES public.ordem_servico(id) ON DELETE CASCADE;


--
-- TOC entry 4796 (class 2606 OID 30208)
-- Name: servico_os fk_servico_os_servico; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.servico_os
    ADD CONSTRAINT fk_servico_os_servico FOREIGN KEY (servico_id) REFERENCES public.servico(id) ON DELETE RESTRICT;


--
-- TOC entry 4791 (class 2606 OID 30141)
-- Name: veiculo_cliente fk_veiculo_cliente_cliente; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.veiculo_cliente
    ADD CONSTRAINT fk_veiculo_cliente_cliente FOREIGN KEY (cliente_id) REFERENCES public.cliente(id);


--
-- TOC entry 4792 (class 2606 OID 30146)
-- Name: veiculo_cliente fk_veiculo_cliente_veiculo; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.veiculo_cliente
    ADD CONSTRAINT fk_veiculo_cliente_veiculo FOREIGN KEY (veiculo_id) REFERENCES public.veiculo(id);


-- Completed on 2026-09-19 16:06:03

--
-- PostgreSQL database dump complete
--

