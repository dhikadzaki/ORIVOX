import { c, print, line, center, terminalWidth } from './output.js';

export interface BannerProps {
  version: string;
  status: string;
  ready: boolean;
}

const logo = [
  '  ██████╗ ██████╗ ██╗ ██╗   ██╗ ██████╗ ██╗  ██╗',
  ' ██╔═══██╗██╔══██╗██║ ██║   ██║██╔═══██╗╚██╗██╔╝',
  ' ██║   ██║██████╔╝██║ ██║   ██║██║   ██║ ╚███╔╝',
  ' ██║   ██║██╔══██╗██║ ╚██╗ ██╔╝██║   ██║ ██╔██╗',
  ' ╚██████╔╝██║  ██║█████╗╚████╔╝ ╚██████╔╝██╔╝ ██╗',
  '  ╚═════╝ ╚═╝  ╚═╝╚════╝ ╚═══╝   ╚═════╝ ╚═╝  ╚═╝',
];

export const showBanner = (props: BannerProps): void => {
  print();
  for (const row of logo) {
    print(`${c('cyan')}${center(row, terminalWidth)}${c('reset')}`);
  }

  const roleLine = 'Software Architect';
  print(`${c('bold')}${center(roleLine, terminalWidth)}${c('reset')}`);

  const statusColor = props.ready ? c('green') : c('yellow');
  const statusLine = `${props.version}  ·  ${props.status}`;
  print(
    `${statusColor}${center(statusLine, terminalWidth)}${c('reset')}`
  );

  print(line(terminalWidth));
};
