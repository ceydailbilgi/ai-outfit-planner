/**
 * İlk açılış ilerlemesi: bir kombin çıkabilmesi için gereken en az parçalar.
 * Üst (ya da elbise) + alt (elbise varsa gerekmez) + ayakkabı.
 */
export type StarterStep = { key: 'top' | 'bottom' | 'shoes'; done: boolean; addCategory: string };

export function starterSteps(categories: string[]): StarterStep[] {
  const has = (c: string) => categories.includes(c);
  const dress = has('dress');
  return [
    { key: 'top', done: has('top') || dress, addCategory: 'top' },
    { key: 'bottom', done: has('bottom') || dress, addCategory: 'bottom' },
    { key: 'shoes', done: has('shoes'), addCategory: 'shoes' },
  ];
}

export function starterDone(categories: string[]): boolean {
  return starterSteps(categories).every((s) => s.done);
}
