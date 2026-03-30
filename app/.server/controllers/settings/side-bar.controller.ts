import { type ActionFunctionArgs } from 'react-router';

import { MethodNotAllowedException } from '~/.server/lib/exceptions';
import { handleServerError, validateJsonData } from '~/.server/lib/utils';
import { type UpdateSideBar, updateSideBarSchema } from '~/.server/schemas/side-bar';
import { sideBarCookie } from '~/.server/services/cookies/cookie.service';

export const sideBarAction = async ({ request }: ActionFunctionArgs) => {
  try {
    switch (request.method) {
      case 'POST': {
        const payload = await validateJsonData<UpdateSideBar>(
          request,
          updateSideBarSchema,
        );
        const { setSideBar } = await sideBarCookie(request);
        return new Response(null, {
          status: 204,
          headers: { 'Set-Cookie': await setSideBar(payload) },
        });
      }

      default: {
        throw new MethodNotAllowedException();
      }
    }
  } catch (error) {
    return handleServerError(error);
  }
};
