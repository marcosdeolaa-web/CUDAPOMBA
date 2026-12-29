# 🍅 Foco Pomodoro+

Uma aplicação web simples e eficaz para usar a técnica Pomodoro, com interface limpa e recurso de som ambiente.

## Características

- ⏱️ **Timer Pomodoro** - Sessões de foco de 25 minutos
- 🔔 **Pausas** - Curta (5 min) após cada foco e longa (15 min) a cada quatro; o próximo modo é selecionado, mas só começa quando você clicar
- 📊 **Estatísticas** - Acompanhe pomodoros completados e minutos focados
- 📝 **Gerenciador de Tarefas** - Adicione e acompanhe suas tarefas do dia
- 🌧️ **Som Ambiente** - Chuva suave gerada pelo próprio navegador, sem arquivo de áudio
- 💾 **Dados Locais** - Tudo fica armazenado no seu navegador, privado e rápido

## Como Usar

1. Abra `index.html` no seu navegador
2. Selecione o modo (Foco, Pausa Curta ou Pausa Longa)
3. Clique em "Começar" para iniciar o timer
4. Adicione tarefas no campo abaixo para acompanhar seu progresso

## Tecnologia

- HTML5
- CSS3
- JavaScript (Vanilla)

Não há instalação, servidor nem dependências.

## Arquivos

- `index.html` - Estrutura da página
- `style.css` - Estilos, com tema claro e escuro conforme o sistema
- `timer-core.js` - Regras de tempo, estatísticas e tarefas, sem acesso à tela
- `script.js` - Liga as regras à página, ao som e ao armazenamento
- `test/timer-core.test.js` - Testes das regras

## Regras

- Só um foco completo conta nas estatísticas; foco interrompido não soma minutos.
- O dia vira à meia-noite no horário do seu aparelho: as estatísticas zeram, as tarefas concluídas saem e as pendentes ficam.
- Um foco que atravessa a meia-noite conta no dia em que terminou.

## Limitações

- O ciclo em andamento não é salvo: fechar ou recarregar a página o descarta (o navegador pede confirmação).
- Os dados não sincronizam entre aparelhos e somem se você limpar os dados do navegador.

## Testes

Com Node.js 22 ou superior:

```
node --test
```

## Licença

Aberto para uso pessoal e educacional.
