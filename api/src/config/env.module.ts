import { Global, Module } from '@nestjs/common'
import { loadEnvFile } from 'node:process'
import { Env, parseEnv } from './env.js'

function loadDotEnv() {
  try {
    loadEnvFile('.env')
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
  }
}

@Global()
@Module({
  providers: [
    {
      provide: Env,
      useFactory: () => {
        loadDotEnv()
        return new Env(parseEnv(process.env))
      },
    },
  ],
  exports: [Env],
})
export class EnvModule {}
