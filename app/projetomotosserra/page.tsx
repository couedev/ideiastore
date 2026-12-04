'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import '../secretonatalino/shinne.css';
import styles from './motosserra-carousel.module.css';
import {
  AlertTriangle,
  ArrowRight,
  Axe,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Cog,
  Droplets,
  Flame,
  Fuel,
  Gauge,
  ListChecks,
  Lock,
  Mail,
  Printer,
  Settings,
  ShieldCheck,
  Smartphone,
  Star,
  Timer,
  TreePine,
  Wrench,
  Zap,
} from 'lucide-react';

// ============================================================
// TROQUE ESTES LINKS PELOS SEUS LINKS DE CHECKOUT
// Ex: Hotmart, Kiwify, Yampi, etc.
// ============================================================
const CHECKOUT_BASICO = 'https://pay.sereja.com.br/checkout/d-AUK3fJ?p=promo10';
const CHECKOUT_COMPLETO = 'https://pay.sereja.com.br/checkout/d-AUK3fJ';
const WHATSAPP_SUPORTE = 'https://wa.me/5500000000000';

const DIAGNOSTICOS = [
  'Motosserra não pega',
  'Motosserra pega e morre',
  'Motosserra só funciona com o afogador',
  'Motosserra falha ou engasga ao acelerar',
  'Motosserra está sem força no corte',
  'Motosserra não está puxando combustível',
  'Motosserra encharca a vela',
  'Motosserra não está lubrificando a corrente',
  'Motosserra superaquece',
  'Motosserra acelera, mas a corrente não gira direito',
];

const IMAGENS_CARROSSEL = Array.from({ length: 10 }, (_, index) => ({
  src: `/motoserra/Diagnostico motosserra (${index + 1}).webp`,
  alt: `Página ${index + 1} do Manual Prático de Diagnóstico e Conserto de Motosserra`,
}));

const IMAGENS_DIAGNOSTICOS = [
  {
    src: '/diagnostico+50/11_motosserra_nao_pega_quando_esta_quente.webp',
    alt: 'Diagnóstico para motosserra que não pega quando está quente',
  },
  {
    src: '/diagnostico+50/12_motosserra_nao_pega_quando_esta_fria.webp',
    alt: 'Diagnóstico para motosserra que não pega quando está fria',
  },
  {
    src: '/diagnostico+50/13_motosserra_esta_soltando_muita_fumaca.webp',
    alt: 'Diagnóstico para motosserra soltando muita fumaça',
  },
  {
    src: '/diagnostico+50/14_motosserra_acelera_sozinha.webp',
    alt: 'Diagnóstico para motosserra que acelera sozinha',
  },
  {
    src: '/diagnostico+50/15_motosserra_nao_mantem_a_marcha_lenta.webp',
    alt: 'Diagnóstico para motosserra que não mantém a marcha lenta',
  },
  {
    src: '/diagnostico+50/16_corrente_gira_mesmo_sem_acelerar.webp',
    alt: 'Diagnóstico para corrente que gira mesmo sem acelerar',
  },
  {
    src: '/diagnostico+50/17_motosserra_consome_muito_combustivel.webp',
    alt: 'Diagnóstico para motosserra que consome muito combustível',
  },
  {
    src: '/diagnostico+50/18_motosserra_esta_vazando_gasolina.webp',
    alt: 'Diagnóstico para motosserra com vazamento de gasolina',
  },
  {
    src: '/diagnostico+50/19_motosserra_esta_vazando_oleo_da_corrente.webp',
    alt: 'Diagnóstico para motosserra com vazamento de óleo da corrente',
  },
  {
    src: '/diagnostico+50/20_motosserra_esta_fazendo_barulho_estranho.webp',
    alt: 'Diagnóstico para motosserra fazendo barulho estranho',
  },
];

const BONUS = [
  {
    numero: '01',
    titulo: 'Guia Rápido de Afiação de Corrente',
    texto: 'Quando afiar, qual lima usar e o passo a passo visual para a corrente cortar como nova.',
    imagem: '/bonus/bonus01.webp',
    imagemAlt: 'Capa do bônus 1: Guia Rápido de Afiação de Corrente',
    icone: Axe,
  },
  {
    numero: '02',
    titulo: 'Tabela de Mistura Gasolina e Óleo 2 Tempos',
    texto: 'As proporções certas para não encharcar a vela, não fundir o motor e não perder força.',
    imagem: '/bonus/bonus02.webp',
    imagemAlt: 'Capa do bônus 2: Tabela de Mistura de Gasolina e Óleo 2 Tempos',
    icone: Fuel,
  },
  {
    numero: '03',
    titulo: 'Checklist de Manutenção Preventiva',
    texto: 'O que revisar antes, durante e depois do uso para sua motosserra durar muito mais.',
    imagem: '/bonus/bonus03.webp',
    imagemAlt: 'Capa do bônus 3: Checklist de Manutenção Preventiva',
    icone: ListChecks,
  },
];

const FAQS = [
  {
    pergunta: 'Eu preciso ser mecânico para usar o manual?',
    resposta:
      'Não. O manual foi feito para quem usa motosserra no dia a dia, mesmo sem experiência em mecânica. Você segue por sintoma: encontra o que está acontecendo, faz os testes indicados e descobre o que verificar primeiro.',
  },
  {
    pergunta: 'Serve para qualquer marca e modelo de motosserra?',
    resposta:
      'Sim, os diagnósticos cobrem os sistemas mais comuns das motosserras 2 tempos: combustível, vela, carburador, filtro de ar, lubrificação da corrente, partida e refrigeração. As rotas são por sintoma, não por marca.',
  },
  {
    pergunta: 'Como eu recebo o material?',
    resposta:
      'Acesso imediato após a confirmação do pagamento. Você recebe o PDF no e-mail e pode usar no celular, tablet, computador ou imprimir.',
  },
  {
    pergunta: 'Qual a diferença do Plano Básico para o Plano Completo?',
    resposta:
      'O Plano Básico inclui só o Manual Prático de Diagnóstico e Conserto de Motosserra por R$ 10. O Plano Completo, por R$ 17, inclui o manual + os 3 bônus estratégicos: afiação de corrente, tabela de mistura e checklist de manutenção.',
  },
  {
    pergunta: 'E se o manual não me ajudar?',
    resposta:
      'Você tem 15 dias de garantia. Se decidir que o material não ajudou você a identificar os sintomas e seguir uma sequência mais clara de diagnóstico, basta solicitar o reembolso e devolveremos todo o valor pago, sem complicação.',
  },
  {
    pergunta: 'Posso usar no celular na hora do trabalho?',
    resposta:
      'Sim. O material é visual e foi pensado para consulta rápida: você abre no celular, escolhe o sintoma e segue a rota Sintoma → Teste → Causa → Solução.',
  },
];

function formatTempo(ms: number) {
  const totalSeg = Math.max(0, Math.floor(ms / 1000));
  const h = String(Math.floor(totalSeg / 3600)).padStart(2, '0');
  const m = String(Math.floor((totalSeg % 3600) / 60)).padStart(2, '0');
  const s = String(totalSeg % 60).padStart(2, '0');
  return { h, m, s };
}

export default function ProjetoMotosserra() {
  const [faqAberto, setFaqAberto] = useState<number | null>(0);
  const [tempoRestante, setTempoRestante] = useState({ h: '23', m: '59', s: '59' });
  const [hoje, setHoje] = useState('');
  const [anoAtual, setAnoAtual] = useState<number | null>(null);

  // Contagem regressiva até o fim do dia. Ajuda na conversão.
  useEffect(() => {
    const atualizar = () => {
      const agora = new Date();
      setHoje(agora.toLocaleDateString('pt-BR'));
      setAnoAtual(agora.getFullYear());
      const fimDoDia = new Date(agora);
      fimDoDia.setHours(23, 59, 59, 999);
      setTempoRestante(formatTempo(fimDoDia.getTime() - agora.getTime()));
    };
    atualizar();
    const id = setInterval(atualizar, 1000);
    return () => clearInterval(id);
  }, []);

  return (
    <main className="min-h-screen bg-white text-zinc-900 antialiased">
      {/* BARRA DE OFERTA */}
      <div className="bg-amber-400 px-4 py-2.5 text-center text-[13px] font-bold leading-tight text-zinc-950 sm:text-sm">
        <span className="mr-1 inline-flex align-middle">
          <Zap className="h-4 w-4" />
        </span>
        Oferta especial disponível apenas hoje{hoje ? ` ${hoje}` : ''}
        <span className="mx-2 hidden sm:inline">•</span>
        <span className="mt-1 block sm:mt-0 sm:inline">
          <Clock className="mr-1 inline h-4 w-4" />
          Termina em {tempoRestante.h}:{tempoRestante.m}:{tempoRestante.s}
        </span>
      </div>

      {/* HERO */}
      <section className="bg-[#0B1F14] px-4 pb-14 pt-10 text-white sm:px-6 lg:px-8">
        <div className="mx-auto max-w-6xl">
          <h1 className="mx-auto max-w-4xl text-center text-3xl font-black leading-[1.1] tracking-tight sm:text-5xl">
            Identifique e resolva os defeitos mais comuns da sua{' '}
            <span className="text-amber-400">motosserra</span>, mesmo sem ser mecânico.
          </h1>

          <p className="mx-auto mt-4 max-w-3xl text-center text-base leading-relaxed text-zinc-300 sm:text-lg">
            Com o Manual Prático, você sabe o que verificar primeiro, o que testar e o que fazer
            quando a motosserra não pega, pega e morre, falha ao acelerar, fica sem força no corte
            ou só funciona com o afogador. Evite trocar peças ou pagar oficina por problemas
            simples.
          </p>

          <div className="mx-auto mt-8 grid max-w-5xl gap-8 lg:grid-cols-2 lg:items-center">
            <div className="relative">
              <div className="relative aspect-[4/3] overflow-hidden rounded-3xl bg-white/5">
                <Image
                  src="/motoserra/mockup%20motosserra.webp"
                  alt="Mockup do Manual Prático de Diagnóstico e Conserto de Motosserra"
                  fill
                  sizes="(max-width: 1024px) 100vw, 50vw"
                  className="object-contain"
                />
              </div>
              <div className="absolute -bottom-4 left-1/2 flex -translate-x-1/2 items-center gap-1 whitespace-nowrap rounded-full bg-white px-4 py-2 text-xs font-bold text-zinc-900 shadow-lg">
                <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                Método por sintoma
              </div>
            </div>

            <div>
              <ul className="space-y-3">
                {[
                  { icone: BookOpen, texto: 'Diagnósticos visuais passo a passo' },
                  { icone: Wrench, texto: 'Evite trocar peças ou pagar oficina à toa' },
                  { icone: TreePine, texto: 'Coloque sua motosserra de volta em funcionamento' },
                  { icone: Zap, texto: 'Acesso imediato após a compra' },
                ].map((item) => (
                  <li key={item.texto} className="flex items-start gap-3">
                    <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-amber-400 text-zinc-950">
                      <Check className="h-4 w-4" strokeWidth={3} />
                    </span>
                    <span className="flex items-center gap-2 text-[15px] font-semibold text-white sm:text-base">
                      <item.icone className="h-5 w-5 text-amber-400" />
                      {item.texto}
                    </span>
                  </li>
                ))}
              </ul>

              <a
                href="#oferta"
                className="mt-7 flex items-center justify-center gap-2 rounded-2xl bg-amber-400 px-6 py-4 text-center text-base font-black text-zinc-950 shadow-[0_10px_30px_rgba(251,191,36,0.35)] transition hover:bg-amber-300 sm:text-lg"
              >
                QUERO CONSERTAR MINHA MOTOSSERRA
                <ArrowRight className="h-5 w-5" strokeWidth={2.5} />
              </a>
              <p className="mt-3 text-center text-xs text-zinc-400">
                De <span className="line-through">R$ 37,00</span> por apenas{' '}
                <strong className="text-amber-300">R$ 10,00</strong> no Plano Básico
              </p>

              <div className="mt-5 flex items-center justify-center gap-4 text-xs font-medium text-zinc-300">
                <span className="flex items-center gap-1.5">
                  <Mail className="h-4 w-4 text-sky-400" /> E no e-mail
                </span>
              </div>
              <p className="mt-2 text-center text-xs text-zinc-400">
                Você recebe tudo na hora, direto no seu e-mail.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* FAIXA DE CONFIANÇA */}
      <section className="border-b bg-zinc-50 px-4 py-4">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-x-8 gap-y-2 text-xs font-bold text-zinc-700 sm:text-sm">
          <span className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-emerald-600" /> Garantia de 15 dias
          </span>
          <span className="flex items-center gap-2">
            <Lock className="h-5 w-5 text-emerald-600" /> Pagamento seguro
          </span>
          <span className="flex items-center gap-2">
            <Smartphone className="h-5 w-5 text-emerald-600" /> Use no celular ou imprima
          </span>
          <span className="flex items-center gap-2">
            <Timer className="h-5 w-5 text-emerald-600" /> Acesso imediato
          </span>
        </div>
      </section>

      {/* VEJA POR DENTRO: CARROSSEL */}
      <section className={styles.section}>
        <div className="mx-auto max-w-6xl">
          <div className={styles.intro}>
            <p className={styles.eyebrow}>FEITO PARA QUEM USA MOTOSSERRA</p>
            <h2>
              Veja por dentro do <span>material</span>
            </h2>
            <p className={styles.description}>
              Cada diagnóstico é visual, prático e organizado para você encontrar o sintoma, fazer
              os testes indicados e saber o que verificar antes de desmontar componentes ou trocar
              peças.
            </p>
          </div>

          <div
            className={styles.carouselWindow}
            role="region"
            aria-label="Prévia das páginas do manual de motosserra"
          >
            <div className={styles.carouselTrack}>
              {[0, 1].map((copyIndex) => (
                <div
                  className={styles.carouselGroup}
                  key={copyIndex}
                  aria-hidden={copyIndex === 1}
                >
                  {IMAGENS_CARROSSEL.map(({ src, alt }) => (
                    <div className={styles.mainImageFrame} key={src}>
                      <Image
                        className={styles.mainImage}
                        src={src}
                        alt={alt}
                        fill
                        sizes="(max-width: 540px) 215px, (max-width: 1200px) 22vw, 270px"
                      />
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* O QUE O MANUAL FAZ */}
      <section className="bg-zinc-50 px-4 py-14 sm:px-6">
        <div className="mx-auto max-w-6xl">
          <h2 className="text-center text-3xl font-black leading-tight sm:text-4xl">
            O que este manual vai fazer pela sua motosserra
          </h2>
          <p className="mx-auto mt-3 max-w-3xl text-center text-zinc-600">
            Identifique o sintoma, faça os testes e descubra o que verificar primeiro.
          </p>

          <div className="mt-8 grid gap-5 md:grid-cols-2">
            {[
              {
                icone: Flame,
                titulo: 'Descobrir por que a motosserra não pega',
                texto:
                  'Você segue uma rota de diagnóstico para conferir combustível, respiro do tanque, vela, afogador, corda de partida e interruptor antes de concluir que existe um problema mais complicado.',
              },
              {
                icone: Gauge,
                titulo: 'Entender por que ela pega, mas morre ou falha ao acelerar',
                texto:
                  'Você verifica alimentação de combustível, filtro de ar, mangueiras, filtro e carburador para encontrar o que está fazendo a motosserra engasgar, perder rotação ou morrer.',
              },
              {
                icone: Fuel,
                titulo: 'Identificar problemas de combustível, vela e carburador',
                texto:
                  'Você aprende o que observar quando a motosserra só funciona afogada, encharca a vela, não puxa combustível ou apresenta falhas relacionadas à mistura, ao fluxo de gasolina e ao carburador.',
              },
              {
                icone: Droplets,
                titulo: 'Encontrar problemas de lubrificação, força e corte',
                texto:
                  'Você sabe o que verificar quando a corrente não está lubrificando, a motosserra superaquece, perde força ou acelera sem cortar como deveria.',
              },
            ].map((card) => (
              <article
                key={card.titulo}
                className="rounded-3xl border bg-white p-6 shadow-sm transition hover:shadow-md"
              >
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
                  <card.icone className="h-6 w-6" />
                </span>
                <h3 className="mt-4 text-lg font-black leading-snug">{card.titulo}</h3>
                <p className="mt-2 text-sm leading-relaxed text-zinc-600">{card.texto}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* URGÊNCIA */}
      <section className="bg-amber-400 px-4 py-10 text-center sm:px-6">
        <div className="mx-auto max-w-4xl">
          <h2 className="text-2xl font-black leading-tight text-zinc-950 sm:text-3xl">
            QUANTO ANTES VOCÊ DESCOBRIR A CAUSA, MAIS RÁPIDO SUA MOTOSSERRA VOLTA A FUNCIONAR
          </h2>
          <p className="mx-auto mt-3 max-w-3xl leading-relaxed text-zinc-800">
            Se você quer <strong>parar de perder tempo tentando descobrir no chute</strong> por
            que a motosserra não está funcionando direito, cada dia de trabalho perdido pode
            significar tempo e dinheiro jogados fora. E cada peça trocada sem necessidade é mais
            dinheiro saindo do seu bolso. Comece hoje a seguir uma sequência lógica de diagnóstico
            antes de desmontar componentes, comprar peças ou pagar oficina.
          </p>
          <a
            href="#oferta"
            className="mt-6 inline-flex items-center gap-2 rounded-2xl bg-zinc-950 px-6 py-3.5 text-sm font-black text-white transition hover:bg-zinc-800"
          >
            QUERO COMEÇAR HOJE <ArrowRight className="h-4 w-4" />
          </a>
        </div>
      </section>

      {/* MAIS DE 50 DIAGNÓSTICOS */}
      <section className={styles.section}>
        <div className="mx-auto max-w-6xl">
          <div className={styles.intro}>
            <p className={styles.eyebrow}>DIAGNÓSTICOS PARA DIFERENTES SINTOMAS</p>
            <h2>
              São mais de 50 tipos de <span>diagnóstico</span>
            </h2>
            <p className={styles.description}>
              Da partida e do motor à corrente e à lubrificação, veja exemplos dos diagnósticos
              visuais que ajudam a encontrar a causa de cada problema.
            </p>
          </div>

          <div
            className={styles.carouselWindow}
            role="region"
            aria-label="Exemplos dos mais de 50 diagnósticos de motosserra"
          >
            <div className={styles.carouselTrack}>
              {[0, 1].map((copyIndex) => (
                <div
                  className={styles.carouselGroup}
                  key={copyIndex}
                  aria-hidden={copyIndex === 1}
                >
                  {IMAGENS_DIAGNOSTICOS.map(({ src, alt }) => (
                    <div className={styles.mainImageFrame} key={src}>
                      <Image
                        className={styles.mainImage}
                        src={src}
                        alt={alt}
                        fill
                        sizes="(max-width: 540px) 215px, (max-width: 1200px) 22vw, 270px"
                      />
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* IDEAL PARA VOCÊ */}
      <section className="px-4 py-14 sm:px-6">
        <div className="mx-auto max-w-6xl">
          <h2 className="text-center text-3xl font-black sm:text-4xl">Ideal para você que:</h2>
          <div className="mt-8 grid gap-5 md:grid-cols-2">
            {[
              {
                icone: AlertTriangle,
                titulo: 'Sua motosserra não pega, pega e morre ou falha ao acelerar',
                texto:
                  'Quer descobrir o que verificar quando ela não dá partida, funciona por alguns segundos e morre, engasga, falha ou perde rotação quando você acelera.',
              },
              {
                icone: Cog,
                titulo: 'Não sabe se o problema está no combustível, na vela ou no carburador',
                texto:
                  'Quer diferenciar falhas no tanque, respiro, filtro de ar, vela, afogador, carburador e outros pontos comuns do sistema.',
              },
              {
                icone: Wrench,
                titulo: 'Quer evitar trocar peças ou pagar oficina sem necessidade',
                texto:
                  'Precisa seguir testes simples antes de comprar componentes, desmontar partes da motosserra ou levar o equipamento para manutenção.',
              },
              {
                icone: Smartphone,
                titulo: 'Quer algo pronto, prático e simples para consultar quando precisar',
                texto:
                  'Busca um manual visual para abrir no celular, tablet ou impresso, escolher o sintoma e seguir a rota de diagnóstico até encontrar a causa provável.',
              },
            ].map((card) => (
              <article key={card.titulo} className="rounded-3xl border p-6">
                <card.icone className="h-7 w-7 text-amber-600" />
                <h3 className="mt-3 text-lg font-black leading-snug">{card.titulo}</h3>
                <p className="mt-2 text-sm leading-relaxed text-zinc-600">{card.texto}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* O QUE VOCÊ VAI RECEBER */}
      <section className="bg-[#0B1F14] px-4 py-14 text-white sm:px-6">
        <div className="mx-auto max-w-6xl">
          <p className="text-center text-xs font-black tracking-[0.2em] text-amber-400">
            ⚡ TUDO O QUE VOCÊ VAI RECEBER
          </p>
          <h2 className="mt-2 text-center text-3xl font-black sm:text-4xl">(ACESSO IMEDIATO)</h2>

          <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_1.2fr]">
            <div className="relative aspect-[4/5] overflow-hidden rounded-3xl bg-white/5 sm:aspect-auto sm:min-h-[420px]">
              <Image
                src="/mockup%20vertical.webp"
                alt="Mockup vertical do Manual Prático de Diagnóstico e Conserto de Motosserra"
                fill
                sizes="(max-width: 1024px) 100vw, 45vw"
                className="object-contain"
              />
            </div>

            <div>
              <p className="text-xs font-black tracking-widest text-amber-400">
                📦 PRODUTO PRINCIPAL
              </p>
              <h3 className="mt-2 text-2xl font-black leading-tight">
                MANUAL PRÁTICO DE DIAGNÓSTICO E CONSERTO DE MOTOSSERRA
              </h3>
              <p className="mt-3 leading-relaxed text-zinc-300">
                Material visual organizado para consulta rápida por sintomas:
              </p>

              <ul className="mt-4 space-y-2">
                {DIAGNOSTICOS.map((d) => (
                  <li key={d} className="flex items-start gap-2.5 text-sm sm:text-[15px]">
                    <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
                    <span>
                      <strong>DIAGNÓSTICO:</strong> {d}
                    </span>
                  </li>
                ))}
              </ul>

              <div className="mt-6 space-y-2 border-t border-white/10 pt-5 text-sm">
                <p className="flex gap-2">
                  <Check className="h-5 w-5 shrink-0 text-amber-400" />
                  <span>
                    <strong>GUIAS RÁPIDOS:</strong> Partida, vela, mistura de gasolina e óleo 2
                    tempos
                  </span>
                </p>
                <p className="flex gap-2">
                  <Check className="h-5 w-5 shrink-0 text-amber-400" />
                  <span>
                    <strong>CHECKLISTS:</strong> O que verificar antes de desmontar ou trocar peças
                  </span>
                </p>
              </div>

              <div className="mt-6">
                <p className="text-sm font-black">Estrutura Visual:</p>
                <ul className="mt-2 grid gap-1.5 text-sm text-zinc-300 sm:grid-cols-2">
                  {[
                    'Diagnósticos separados por sintoma',
                    'Rotas visuais passo a passo',
                    'Sintoma → Teste → Causa → Solução',
                    'Tabelas de sintomas e causas prováveis',
                    'Testes simples e práticos',
                    'Mapas visuais dos principais componentes',
                    'Tabelas de mistura de gasolina e óleo',
                    'Checklists de diagnóstico rápido',
                  ].map((item) => (
                    <li key={item} className="flex gap-2">
                      <span className="text-amber-400">•</span> {item}
                    </li>
                  ))}
                </ul>
              </div>

              <p className="mt-6 rounded-2xl bg-amber-400 px-4 py-3 text-center text-sm font-black text-zinc-950">
                + 3 Super Bônus Estratégicos no Plano Completo 👇
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* BÔNUS */}
      <section className="px-4 py-14 sm:px-6">
        <div className="mx-auto max-w-6xl">
          <h2 className="text-center text-3xl font-black leading-tight sm:text-4xl">
            🎁 Bônus Inclusos, ao adquirir o Plano Completo você leva 3 SUPER BÔNUS ESTRATÉGICOS!
          </h2>
          <p className="mt-2 text-center text-sm font-bold text-red-600">
            (disponíveis apenas hoje · se comprar depois, não ganha)
          </p>

          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {BONUS.map((b) => (
              <article
                key={b.numero}
                className="relative overflow-hidden rounded-3xl border-2 border-amber-400/60 bg-amber-50 p-6"
              >
                <span className="absolute right-4 top-4 rounded-full bg-amber-400 px-2.5 py-1 text-[11px] font-black text-zinc-950">
                  BÔNUS {b.numero}
                </span>
                <div className="relative mt-4 aspect-square overflow-hidden rounded-2xl bg-white">
                  <Image
                    src={b.imagem}
                    alt={b.imagemAlt}
                    fill
                    sizes="(max-width: 640px) 100vw, (max-width: 1024px) 45vw, 30vw"
                    className="object-contain"
                  />
                </div>
                <b.icone className="mt-4 h-8 w-8 text-amber-600" />
                <h3 className="mt-2 pr-16 text-lg font-black leading-snug">{b.titulo}</h3>
                <p className="mt-2 text-sm leading-relaxed text-zinc-700">{b.texto}</p>
                <p className="mt-3 text-xs font-bold text-emerald-700">
                  ✓ Incluso apenas no Plano Completo: R$ 17
                </p>
              </article>
            ))}
          </div>

        </div>
      </section>

      {/* OFERTA */}
      <section id="oferta" className="scroll-mt-24 bg-zinc-50 px-4 py-14 sm:px-6">
        <div className="mx-auto max-w-6xl">
          <p className="text-center text-xs font-black tracking-[0.2em] text-red-600">
            ⏰ OFERTA VÁLIDA POR TEMPO LIMITADO
          </p>
          <h2 className="mt-2 text-center text-3xl font-black leading-tight sm:text-4xl">
            Garanta enquanto o Plano Completo está em promoção
          </h2>
          <p className="mt-2 text-center text-zinc-600">
            Válido somente hoje{hoje ? <>, <strong>{hoje}</strong></> : null} · 🔥 Última
            chance, a oferta termina hoje!
          </p>

          {/* Contador */}
          <div className="mx-auto mt-6 flex max-w-md items-center justify-center gap-3">
            {[
              { valor: tempoRestante.h, rotulo: 'horas' },
              { valor: tempoRestante.m, rotulo: 'min' },
              { valor: tempoRestante.s, rotulo: 'seg' },
            ].map((t) => (
              <div
                key={t.rotulo}
                className="w-24 rounded-2xl bg-zinc-950 px-3 py-3 text-center text-white"
              >
                <p className="text-2xl font-black tabular-nums">{t.valor}</p>
                <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                  {t.rotulo}
                </p>
              </div>
            ))}
          </div>

          <div className="mx-auto mt-8 grid max-w-5xl gap-6 lg:grid-cols-2 lg:items-stretch">
            {/* PLANO BÁSICO: R$ 10 */}
            <article className="flex flex-col rounded-3xl border bg-white p-6 shadow-sm sm:p-7">
              <p className="text-sm font-black tracking-wide text-zinc-500">🔥 PLANO BÁSICO</p>
              <h3 className="mt-2 text-xl font-black">Só o Manual</h3>
              <p className="mt-3 text-sm text-zinc-600">
                de <span className="line-through">R$ 37,00</span> por:
              </p>
              <p className="mt-1 text-5xl font-black tracking-tight">
                R$ 10<span className="text-2xl">,00</span>
              </p>
              <p className="mt-1 text-sm font-bold text-zinc-600">
                ou 2x de R$ 5,00 no cartão
              </p>
              <p className="mt-3 inline-flex w-fit rounded-full bg-emerald-100 px-3 py-1 text-xs font-black text-emerald-700">
                Desconto de 73% • Você economiza R$ 27,00
              </p>

              <p className="mt-5 text-sm font-black">O que você recebe:</p>
              <ul className="mt-3 flex-1 space-y-2.5 text-sm">
                <li className="flex gap-2">
                  <Check className="h-5 w-5 shrink-0 text-emerald-600" />
                  Manual Prático de Diagnóstico e Conserto de Motosserra (PDF)
                </li>
                <li className="flex gap-2">
                  <Check className="h-5 w-5 shrink-0 text-emerald-600" />
                  Diagnósticos por sintoma + rotas visuais passo a passo
                </li>
                <li className="flex gap-2">
                  <Check className="h-5 w-5 shrink-0 text-emerald-600" />
                  Guias rápidos e checklists
                </li>
                <li className="flex gap-2">
                  <Check className="h-5 w-5 shrink-0 text-emerald-600" />
                  Acesso imediato no e-mail
                </li>
                <li className="flex gap-2 text-zinc-400">
                  <span className="flex h-5 w-5 items-center justify-center">✕</span>
                  <span className="line-through">3 bônus estratégicos</span>
                </li>
              </ul>

              <a
                href={CHECKOUT_BASICO}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-6 flex items-center justify-center gap-2 rounded-2xl bg-zinc-950 px-6 py-4 text-center font-black text-white transition hover:bg-zinc-800"
              >
                QUERO PLANO BÁSICO
              </a>
              <p className="mt-3 text-center text-xs text-zinc-500">
                ⚠️ Atenção: temos uma oferta ainda melhor com os 3 bônus! Veja abaixo.
              </p>
            </article>

            {/* PLANO COMPLETO: R$ 17 */}
            <article className="relative flex flex-col rounded-3xl border-2 border-amber-500 bg-white p-6 shadow-[0_20px_50px_rgba(245,158,11,0.20)] sm:p-7">
              <span className="absolute -top-3.5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-amber-400 px-4 py-1.5 text-xs font-black text-zinc-950 shadow">
                ⭐ MAIS ESCOLHIDO • MELHOR OFERTA
              </span>
              <p className="text-sm font-black tracking-wide text-amber-600">
                🔥 PLANO COMPLETO
              </p>
              <h3 className="mt-2 text-xl font-black">Manual + 3 Bônus</h3>
              <p className="mt-3 text-sm text-zinc-600">
                de <span className="line-through">R$ 67,00</span> por:
              </p>
              <p className="mt-1 text-5xl font-black tracking-tight text-zinc-950">
                R$ 17<span className="text-2xl">,00</span>
              </p>
              <p className="mt-1 text-sm font-bold text-zinc-600">
                ou 4x de R$ 4,25 no cartão
              </p>
              <p className="mt-3 inline-flex w-fit rounded-full bg-emerald-100 px-3 py-1 text-xs font-black text-emerald-700">
                Desconto de 75% • Você economiza R$ 50,00
              </p>

              <p className="mt-5 text-sm font-black">O que você recebe:</p>
              <ul className="mt-3 flex-1 space-y-2.5 text-sm">
                <li className="flex gap-2">
                  <Check className="h-5 w-5 shrink-0 text-emerald-600" />
                  <span>
                    <strong>Tudo do Plano Básico:</strong> manual completo em PDF
                  </span>
                </li>
                <li className="flex gap-2">
                  <Check className="h-5 w-5 shrink-0 text-emerald-600" />
                  Bônus 1: Guia Rápido de Afiação de Corrente
                </li>
                <li className="flex gap-2">
                  <Check className="h-5 w-5 shrink-0 text-emerald-600" />
                  Bônus 2: Tabela de Mistura Gasolina e Óleo 2 Tempos
                </li>
                <li className="flex gap-2">
                  <Check className="h-5 w-5 shrink-0 text-emerald-600" />
                  Bônus 3: Checklist de Manutenção Preventiva
                </li>
              </ul>

              <a
                href={CHECKOUT_COMPLETO}
                target="_blank"
                rel="noopener noreferrer"
                className="natal-shinne mt-6 flex items-center justify-center gap-2 rounded-2xl bg-amber-400 px-6 py-4 text-center font-black text-zinc-950 shadow-[0_10px_30px_rgba(251,191,36,0.35)] transition hover:bg-amber-300"
              >
                QUERO PLANO COMPLETO
              </a>
              <p className="mt-3 flex items-center justify-center gap-1.5 text-center text-xs font-bold text-emerald-700">
                <ShieldCheck className="h-4 w-4" /> Garantia de 15 dias • Acesso imediato
              </p>
            </article>
          </div>

          <p className="mt-5 text-center text-xs text-zinc-500">
            🔒 Compra 100% segura e protegida • Pagamento processado por plataforma segura
          </p>
        </div>
      </section>

      {/* GARANTIA */}
      <section className="px-4 py-12 sm:px-6">
        <div className="mx-auto grid max-w-5xl items-center gap-6 rounded-3xl border bg-white p-6 shadow-sm sm:p-8 md:grid-cols-[auto_1fr]">
          {/* ESPAÇO DO SELO DE GARANTIA */}
          <div className="mx-auto flex h-36 w-36 flex-col items-center justify-center gap-1 rounded-full border-2 border-dashed border-emerald-600/40 bg-emerald-50 text-center">
            <ShieldCheck className="h-8 w-8 text-emerald-700" />
            <p className="text-xs font-black leading-tight text-emerald-800">
              SELO DE GARANTIA
              <br />
              15 DIAS
            </p>
            <p className="text-[10px] text-zinc-500">Espaço para o selo</p>
          </div>
          <div>
            <h2 className="text-2xl font-black sm:text-3xl">Garantia de 15 dias</h2>
            <p className="mt-1 font-bold text-emerald-700">
              Seu investimento é totalmente seguro
            </p>
            <p className="mt-3 leading-relaxed text-zinc-600">
              Oferecemos <strong>15 dias de garantia</strong> para você avaliar o manual. Se
              decidir que o material não ajudou você a identificar os sintomas e seguir uma
              sequência mais clara de diagnóstico, basta solicitar o reembolso e devolveremos todo
              o valor pago. <strong>Sem complicação, sem burocracia.</strong>
            </p>
          </div>
        </div>
      </section>

      {/* COMO FUNCIONA O ACESSO */}
      <section className="bg-zinc-50 px-4 py-14 sm:px-6">
        <div className="mx-auto max-w-6xl">
          <h2 className="text-center text-3xl font-black sm:text-4xl">Como funciona o acesso</h2>
          <p className="mt-2 text-center text-zinc-600">
            Passo a passo: do pagamento ao diagnóstico da sua motosserra
          </p>
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                n: '01',
                icone: Lock,
                titulo: 'Finalize a compra de forma segura',
                texto:
                  'Você conclui o pagamento de forma 100% segura e protegida pela plataforma de pagamento.',
              },
              {
                n: '02',
                icone: Mail,
                titulo: 'Receba o PDF no e-mail',
                texto:
                  'Acesso imediato após a confirmação do pagamento. O manual em PDF chega direto no seu e-mail.',
              },
              {
                n: '03',
                icone: Printer,
                titulo: 'Imprima ou use no celular',
                texto:
                  'Imprima em casa, na gráfica ou consulte direto pelo celular, tablet ou computador, onde quiser.',
              },
              {
                n: '04',
                icone: Wrench,
                titulo: 'Escolha o sintoma e siga a rota',
                texto:
                  'Quando a motosserra apresentar uma falha, abra o manual, encontre o sintoma e siga a sequência Sintoma → Teste → Causa → Solução.',
              },
            ].map((passo) => (
              <article key={passo.n} className="rounded-3xl border bg-white p-6">
                <span className="text-3xl font-black text-amber-500">{passo.n}</span>
                <passo.icone className="mt-3 h-6 w-6 text-emerald-700" />
                <h3 className="mt-2 font-black leading-snug">{passo.titulo}</h3>
                <p className="mt-2 text-sm leading-relaxed text-zinc-600">{passo.texto}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="px-4 py-14 sm:px-6">
        <div className="mx-auto max-w-3xl">
          <h2 className="text-center text-3xl font-black sm:text-4xl">Perguntas Frequentes</h2>
          <p className="mt-2 text-center text-zinc-600">
            Tire suas dúvidas antes de garantir seu manual
          </p>
          <div className="mt-8 space-y-3">
            {FAQS.map((faq, i) => (
              <div key={faq.pergunta} className="overflow-hidden rounded-2xl border bg-white">
                <button
                  onClick={() => setFaqAberto(faqAberto === i ? null : i)}
                  className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left"
                >
                  <span className="font-bold">{faq.pergunta}</span>
                  <ChevronDown
                    className={`h-5 w-5 shrink-0 transition-transform ${
                      faqAberto === i ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {faqAberto === i && (
                  <p className="border-t bg-zinc-50 px-5 py-4 text-sm leading-relaxed text-zinc-600">
                    {faq.resposta}
                  </p>
                )}
              </div>
            ))}
          </div>

          <div className="mt-10 rounded-3xl bg-[#0B1F14] p-6 text-center text-white sm:p-8">
            <Settings className="mx-auto h-8 w-8 text-amber-400" />
            <h3 className="mt-3 text-2xl font-black">
              Pronto para voltar a cortar sem dor de cabeça?
            </h3>
            <p className="mx-auto mt-2 max-w-xl text-sm leading-relaxed text-zinc-300">
              Garanta hoje o Manual Prático de Diagnóstico e Conserto de Motosserra a partir de{' '}
              <strong className="text-amber-300">R$ 10</strong>. Ou leve o completo com os 4
              bônus por <strong className="text-amber-300">R$ 17</strong>.
            </p>
            <a
              href="#oferta"
              className="mt-5 inline-flex items-center gap-2 rounded-2xl bg-amber-400 px-6 py-3.5 font-black text-zinc-950 transition hover:bg-amber-300"
            >
              VER A OFERTA <ArrowRight className="h-5 w-5" />
            </a>
            <p className="mt-3 text-xs text-zinc-400">
              Oferta válida somente hoje, {hoje} • Garantia de 15 dias
            </p>
          </div>
        </div>
      </section>

      {/* RODAPÉ */}
      <footer className="border-t bg-white px-4 py-8 text-center text-xs leading-relaxed text-zinc-500">
        <p className="font-bold text-zinc-700">
          Manual Prático de Diagnóstico e Conserto de Motosserra
        </p>
        <p className="mx-auto mt-2 max-w-2xl">
          Este produto não substitui o acompanhamento de um profissional qualificado quando o
          reparo exigir ferramentas especiais ou apresentar risco. Sempre desligue a motosserra e
          siga as normas de segurança antes de qualquer verificação.
        </p>
        <p className="mt-3">
          Dúvidas? Fale com o suporte:{' '}
          <a href={WHATSAPP_SUPORTE} className="font-bold text-emerald-700 underline">
            WhatsApp
          </a>
        </p>
        <p className="mt-2">
          © {anoAtual ? `${anoAtual} • ` : ''}Todos os direitos reservados.
        </p>
      </footer>

      {/* BARRA FIXA: CONVERSÃO MOBILE */}
      <div className="fixed inset-x-0 bottom-0 z-50 border-t bg-white/95 px-4 py-3 shadow-[0_-8px_30px_rgba(0,0,0,0.12)] backdrop-blur lg:hidden">
        <div className="mx-auto flex max-w-xl items-center justify-between gap-3">
          <div className="leading-tight">
            <p className="text-[11px] font-bold text-zinc-500">
              Plano Completo • <span className="line-through">R$ 67</span>
            </p>
            <p className="text-lg font-black">
              R$ 17 <span className="text-xs font-bold text-emerald-700">• 3 bônus</span>
            </p>
          </div>
          <a
            href="#oferta"
            className="flex items-center gap-1.5 rounded-xl bg-amber-400 px-5 py-3 text-sm font-black text-zinc-950"
          >
            QUERO O MEU <ArrowRight className="h-4 w-4" />
          </a>
        </div>
      </div>
      {/* Espaço para a barra fixa não cobrir o rodapé no mobile */}
      <div className="h-16 lg:hidden" />
    </main>
  );
}
