import { type ActionFunctionArgs } from 'react-router';

import { MethodNotAllowedException } from '../lib/exceptions';
import { validateJsonData } from '../lib/utils';
import { type UpdateSideBar, updateSideBarSchema } from '../schemas/side-bar';
import { sideBarCookie } from '../services/cookie.service';

export const sideBarAction = async ({ request }: ActionFunctionArgs) => {
  switch (request.method) {
    case 'POST': {
      const payload = await validateJsonData<UpdateSideBar>(request, updateSideBarSchema);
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
};
