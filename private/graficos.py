from pathlib import Path
import csv
from collections import Counter, defaultdict
from datetime import datetime

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.ticker import FuncFormatter

RAIZ = Path(__file__).resolve().parent
ARQUIVO_DADOS = RAIZ / "dados" / "encomendas.csv"
PASTA_GRAFICOS = RAIZ.parent / "public" / "graficos"
PASTA_GRAFICOS.mkdir(parents=True, exist_ok=True)

MARROM = "#765638"
TERRACOTA = "#E98762"
BEGE = "#F8E4D2"
FUNDO = "#FFFAF6"
CINZA = "#927D6D"

def converter_data(valor):
    valor = (valor or "").strip()
    for formato in ("%d/%m/%Y", "%Y-%m-%d"):
        try:
            return datetime.strptime(valor, formato)
        except ValueError:
            pass
    return None

def carregar_encomendas():
    if not ARQUIVO_DADOS.exists():
        raise FileNotFoundError(f"Arquivo não encontrado: {ARQUIVO_DADOS}")

    with ARQUIVO_DADOS.open("r", encoding="utf-8-sig", newline="") as arquivo:
        leitor = csv.DictReader(arquivo)
        campos = {"data", "cliente", "produto", "valor", "status"}
        if not campos.issubset(set(leitor.fieldnames or [])):
            raise ValueError("O CSV precisa ter as colunas: data, cliente, produto, valor, status.")

        encomendas = []
        for linha in leitor:
            data = converter_data(linha.get("data"))
            produto = (linha.get("produto") or "").strip()
            status = (linha.get("status") or "Não informado").strip()
            try:
                valor = float((linha.get("valor") or "0").replace(",", "."))
            except ValueError:
                valor = 0.0

            if data and produto:
                encomendas.append({
                    "data": data,
                    "produto": produto,
                    "status": status,
                    "valor": valor
                })
        return encomendas

def configurar_grafico(figura, eixo, titulo):
    figura.patch.set_facecolor(FUNDO)
    eixo.set_facecolor(FUNDO)
    eixo.set_title(titulo, loc="left", color=MARROM, fontsize=14, fontweight="bold", pad=16)
    eixo.spines[["top", "right", "left"]].set_visible(False)
    eixo.spines["bottom"].set_color(BEGE)
    eixo.tick_params(colors=CINZA, labelsize=9)
    eixo.grid(axis="y", color=BEGE, linewidth=0.8)
    eixo.set_axisbelow(True)

def salvar(figura, nome):
    figura.tight_layout()
    figura.savefig(PASTA_GRAFICOS / nome, dpi=170, bbox_inches="tight", facecolor=FUNDO)
    plt.close(figura)

def grafico_sem_dados(nome, titulo, mensagem):
    figura, eixo = plt.subplots(figsize=(8, 3.5))
    configurar_grafico(figura, eixo, titulo)
    eixo.axis("off")
    eixo.text(0.5, 0.48, mensagem, ha="center", va="center", color=CINZA, fontsize=11)
    salvar(figura, nome)

def grafico_faturamento(encomendas):
    confirmados = {"confirmada", "confirmado", "concluida", "concluído", "concluida", "entregue", "paga", "pago"}
    valores = defaultdict(float)

    for encomenda in encomendas:
        status = encomenda["status"].casefold()
        if status in confirmados:
            chave = encomenda["data"].strftime("%Y-%m")
            valores[chave] += encomenda["valor"]

    if not valores:
        grafico_sem_dados("faturamento_mensal.png", "Faturamento por mês", "Sem encomendas confirmadas com valor informado.")
        return

    meses = sorted(valores)
    rotulos = [datetime.strptime(mes, "%Y-%m").strftime("%m/%Y") for mes in meses]
    totais = [valores[mes] for mes in meses]
    figura, eixo = plt.subplots(figsize=(8, 3.5))
    configurar_grafico(figura, eixo, "Faturamento por mês")
    barras = eixo.bar(rotulos, totais, color=TERRACOTA, width=0.58, zorder=3)
    eixo.yaxis.set_major_formatter(FuncFormatter(lambda valor, _: f"R$ {valor:,.0f}".replace(",", ".")))
    eixo.bar_label(barras, labels=[f"R$ {valor:,.2f}".replace(",", "X").replace(".", ",").replace("X", ".") for valor in totais], padding=4, fontsize=8, color=MARROM)
    eixo.set_ylim(0, max(totais) * 1.2 if max(totais) else 1)
    salvar(figura, "faturamento_mensal.png")

def grafico_status(encomendas):
    contagem = Counter(item["status"].strip().capitalize() for item in encomendas)
    if not contagem:
        grafico_sem_dados("status_encomendas.png", "Status das encomendas", "Nenhuma encomenda cadastrada no arquivo CSV.")
        return

    figura, eixo = plt.subplots(figsize=(8, 3.5))
    configurar_grafico(figura, eixo, "Status das encomendas")
    rotulos = list(contagem.keys())
    valores = list(contagem.values())
    barras = eixo.barh(rotulos, valores, color=[TERRACOTA, MARROM, "#C9A98E", "#A7B58B"] * ((len(rotulos) // 4) + 1), zorder=3)
    eixo.invert_yaxis()
    eixo.bar_label(barras, padding=5, color=MARROM, fontsize=9)
    eixo.set_xlim(0, max(valores) * 1.2)
    salvar(figura, "status_encomendas.png")

def grafico_produtos(encomendas):
    contagem = Counter(item["produto"] for item in encomendas)
    if not contagem:
        grafico_sem_dados("produtos_mais_pedidos.png", "Produtos mais pedidos", "Nenhum produto encontrado nas encomendas.")
        return

    principais = contagem.most_common(8)
    nomes = [item[0] for item in principais][::-1]
    quantidades = [item[1] for item in principais][::-1]
    figura, eixo = plt.subplots(figsize=(9, 3.8))
    configurar_grafico(figura, eixo, "Produtos mais pedidos")
    barras = eixo.barh(nomes, quantidades, color=TERRACOTA, zorder=3)
    eixo.bar_label(barras, padding=5, color=MARROM, fontsize=9)
    eixo.set_xlim(0, max(quantidades) * 1.2)
    salvar(figura, "produtos_mais_pedidos.png")

def main():
    encomendas = carregar_encomendas()
    grafico_faturamento(encomendas)
    grafico_status(encomendas)
    grafico_produtos(encomendas)
    print(f"Gráficos gerados em: {PASTA_GRAFICOS}")
    print(f"Encomendas válidas encontradas: {len(encomendas)}")

if __name__ == "__main__":
    main()
