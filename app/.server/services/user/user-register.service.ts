import type { RegisterInfo } from '~/.server/controllers/register.controller';

interface RegisterUserArgs {
  name: string;
  handle: string;
  registerInfo: RegisterInfo;
}

export const registerUser = async ({ name, handle, registerInfo }: RegisterUserArgs) => {
  console.log('Registering user:', { name, handle, registerInfo });
  // TODO: Implement the actual user registration logic here
};
