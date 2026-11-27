---
layout: default
title: Licenças e atribuições — BusBus
permalink: /licenses
---

# Licenças e atribuições — BusBus

Última atualização: 27 de novembro de 2026

O BusBus é feito com a ajuda de bibliotecas e serviços de terceiros, gratuitos e abertos. O devido crédito vai todo pra eles.

## O BusBus

Código aberto sob a **GNU General Public License v3.0** (GPL-3.0): livre para usar, estudar, modificar e compartilhar, com a condição de que cópias e versões modificadas continuem abertas sob a mesma licença. Texto completo: [LICENSE](https://github.com/rilclesaraiva/BusBus/blob/main/LICENSE).

## Bibliotecas incluídas no app

- **[Leaflet](https://leafletjs.com)**: desenha o mapa interativo. Licença BSD-2-Clause.
- **[leaflet-rotate](https://github.com/Raruto/leaflet-rotate)**: rotação do mapa. Licença MIT.
- **[Capacitor](https://capacitorjs.com)** (`@capacitor/core`, `@capacitor/android`, `@capacitor/app`, `@capacitor/filesystem`, `@capacitor/local-notifications`, `@capacitor/share`, `@capacitor/status-bar`): empacota o site como app Android. Licença MIT.

## Serviços de terceiros

- **[OpenStreetMap](https://www.openstreetmap.org)**: imagens do mapa e busca de endereços (via Nominatim), fornecidas pelos colaboradores do OpenStreetMap, sob a Open Database License (ODbL). © colaboradores do OpenStreetMap.
- **[Photon (Komoot)](https://photon.komoot.io)**: sugestões de endereço enquanto você digita, com dados do OpenStreetMap (ODbL).
- **[Open-Meteo](https://open-meteo.com)**: previsão do tempo, usada no widget de clima. Licença CC BY 4.0.
- **[ipapi.co](https://ipapi.co)**: estimativa de localização aproximada por IP, usada só quando o GPS falha ou é negado.
- **[GitHub](https://github.com)**: consulta pública à última Release, usada pelo aviso de atualização do app Android e a foto do desenvolvedor na tela Sobre.
- **[Cloudflare Workers](https://workers.cloudflare.com)**: hospeda o proxy próprio do BusBus, que repassa as consultas ao serviço de dados de transporte.

## Dados de transporte

- **Dados em tempo real:** paradas, linhas e posição dos ônibus vêm de um serviço de dados de transporte público de Belém, acessado através do proxy próprio do BusBus.
- **Itinerários:** as listas de ruas de "Ruas da linha" vêm dos itinerários oficiais publicados pela [Prefeitura de Belém](https://seguranca.belem.pa.gov.br/linhas/), através da Segbel (Segurança, Ordem Pública e Mobilidade).

O que cada serviço recebe de você está descrito na [Política de Privacidade](privacy).
