/* eslint-disable @typescript-eslint/ban-types */
import type { ClientLoaderFunctionArgs, LoaderFunctionArgs } from 'react-router';

// * 서버와 클라이언트 데이터 병합
export const hydrateData = async <
  S extends (args: LoaderFunctionArgs<any>) => Promise<any>,
  C extends (args: ClientLoaderFunctionArgs) => Promise<any>,
>(
  args: ClientLoaderFunctionArgs,
  clientFunc: C,
) => {
  const [serverData, clientData] = await Promise.all([
    args.serverLoader() as ReturnType<S>,
    clientFunc(args),
  ]);
  return {
    ...serverData,
    ...clientData,
  } as Awaited<ReturnType<S>> & Awaited<ReturnType<C>>;
};
