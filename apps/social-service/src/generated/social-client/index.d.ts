
/**
 * Client
**/

import * as runtime from './runtime/library.js';
import $Types = runtime.Types // general types
import $Public = runtime.Types.Public
import $Utils = runtime.Types.Utils
import $Extensions = runtime.Types.Extensions
import $Result = runtime.Types.Result

export type PrismaPromise<T> = $Public.PrismaPromise<T>


/**
 * Model PlatformConnection
 * 
 */
export type PlatformConnection = $Result.DefaultSelection<Prisma.$PlatformConnectionPayload>
/**
 * Model PublishJob
 * 
 */
export type PublishJob = $Result.DefaultSelection<Prisma.$PublishJobPayload>
/**
 * Model TrendReport
 * 
 */
export type TrendReport = $Result.DefaultSelection<Prisma.$TrendReportPayload>
/**
 * Model AdCampaign
 * 
 */
export type AdCampaign = $Result.DefaultSelection<Prisma.$AdCampaignPayload>
/**
 * Model AdSet
 * 
 */
export type AdSet = $Result.DefaultSelection<Prisma.$AdSetPayload>
/**
 * Model Ad
 * 
 */
export type Ad = $Result.DefaultSelection<Prisma.$AdPayload>

/**
 * ##  Prisma Client ʲˢ
 * 
 * Type-safe database client for TypeScript & Node.js
 * @example
 * ```
 * const prisma = new PrismaClient()
 * // Fetch zero or more PlatformConnections
 * const platformConnections = await prisma.platformConnection.findMany()
 * ```
 *
 * 
 * Read more in our [docs](https://www.prisma.io/docs/reference/tools-and-interfaces/prisma-client).
 */
export class PrismaClient<
  ClientOptions extends Prisma.PrismaClientOptions = Prisma.PrismaClientOptions,
  U = 'log' extends keyof ClientOptions ? ClientOptions['log'] extends Array<Prisma.LogLevel | Prisma.LogDefinition> ? Prisma.GetEvents<ClientOptions['log']> : never : never,
  ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs
> {
  [K: symbol]: { types: Prisma.TypeMap<ExtArgs>['other'] }

    /**
   * ##  Prisma Client ʲˢ
   * 
   * Type-safe database client for TypeScript & Node.js
   * @example
   * ```
   * const prisma = new PrismaClient()
   * // Fetch zero or more PlatformConnections
   * const platformConnections = await prisma.platformConnection.findMany()
   * ```
   *
   * 
   * Read more in our [docs](https://www.prisma.io/docs/reference/tools-and-interfaces/prisma-client).
   */

  constructor(optionsArg ?: Prisma.Subset<ClientOptions, Prisma.PrismaClientOptions>);
  $on<V extends U>(eventType: V, callback: (event: V extends 'query' ? Prisma.QueryEvent : Prisma.LogEvent) => void): void;

  /**
   * Connect with the database
   */
  $connect(): $Utils.JsPromise<void>;

  /**
   * Disconnect from the database
   */
  $disconnect(): $Utils.JsPromise<void>;

  /**
   * Add a middleware
   * @deprecated since 4.16.0. For new code, prefer client extensions instead.
   * @see https://pris.ly/d/extensions
   */
  $use(cb: Prisma.Middleware): void

/**
   * Executes a prepared raw query and returns the number of affected rows.
   * @example
   * ```
   * const result = await prisma.$executeRaw`UPDATE User SET cool = ${true} WHERE email = ${'user@email.com'};`
   * ```
   * 
   * Read more in our [docs](https://www.prisma.io/docs/reference/tools-and-interfaces/prisma-client/raw-database-access).
   */
  $executeRaw<T = unknown>(query: TemplateStringsArray | Prisma.Sql, ...values: any[]): Prisma.PrismaPromise<number>;

  /**
   * Executes a raw query and returns the number of affected rows.
   * Susceptible to SQL injections, see documentation.
   * @example
   * ```
   * const result = await prisma.$executeRawUnsafe('UPDATE User SET cool = $1 WHERE email = $2 ;', true, 'user@email.com')
   * ```
   * 
   * Read more in our [docs](https://www.prisma.io/docs/reference/tools-and-interfaces/prisma-client/raw-database-access).
   */
  $executeRawUnsafe<T = unknown>(query: string, ...values: any[]): Prisma.PrismaPromise<number>;

  /**
   * Performs a prepared raw query and returns the `SELECT` data.
   * @example
   * ```
   * const result = await prisma.$queryRaw`SELECT * FROM User WHERE id = ${1} OR email = ${'user@email.com'};`
   * ```
   * 
   * Read more in our [docs](https://www.prisma.io/docs/reference/tools-and-interfaces/prisma-client/raw-database-access).
   */
  $queryRaw<T = unknown>(query: TemplateStringsArray | Prisma.Sql, ...values: any[]): Prisma.PrismaPromise<T>;

  /**
   * Performs a raw query and returns the `SELECT` data.
   * Susceptible to SQL injections, see documentation.
   * @example
   * ```
   * const result = await prisma.$queryRawUnsafe('SELECT * FROM User WHERE id = $1 OR email = $2;', 1, 'user@email.com')
   * ```
   * 
   * Read more in our [docs](https://www.prisma.io/docs/reference/tools-and-interfaces/prisma-client/raw-database-access).
   */
  $queryRawUnsafe<T = unknown>(query: string, ...values: any[]): Prisma.PrismaPromise<T>;


  /**
   * Allows the running of a sequence of read/write operations that are guaranteed to either succeed or fail as a whole.
   * @example
   * ```
   * const [george, bob, alice] = await prisma.$transaction([
   *   prisma.user.create({ data: { name: 'George' } }),
   *   prisma.user.create({ data: { name: 'Bob' } }),
   *   prisma.user.create({ data: { name: 'Alice' } }),
   * ])
   * ```
   * 
   * Read more in our [docs](https://www.prisma.io/docs/concepts/components/prisma-client/transactions).
   */
  $transaction<P extends Prisma.PrismaPromise<any>[]>(arg: [...P], options?: { isolationLevel?: Prisma.TransactionIsolationLevel }): $Utils.JsPromise<runtime.Types.Utils.UnwrapTuple<P>>

  $transaction<R>(fn: (prisma: Omit<PrismaClient, runtime.ITXClientDenyList>) => $Utils.JsPromise<R>, options?: { maxWait?: number, timeout?: number, isolationLevel?: Prisma.TransactionIsolationLevel }): $Utils.JsPromise<R>


  $extends: $Extensions.ExtendsHook<"extends", Prisma.TypeMapCb, ExtArgs>

      /**
   * `prisma.platformConnection`: Exposes CRUD operations for the **PlatformConnection** model.
    * Example usage:
    * ```ts
    * // Fetch zero or more PlatformConnections
    * const platformConnections = await prisma.platformConnection.findMany()
    * ```
    */
  get platformConnection(): Prisma.PlatformConnectionDelegate<ExtArgs>;

  /**
   * `prisma.publishJob`: Exposes CRUD operations for the **PublishJob** model.
    * Example usage:
    * ```ts
    * // Fetch zero or more PublishJobs
    * const publishJobs = await prisma.publishJob.findMany()
    * ```
    */
  get publishJob(): Prisma.PublishJobDelegate<ExtArgs>;

  /**
   * `prisma.trendReport`: Exposes CRUD operations for the **TrendReport** model.
    * Example usage:
    * ```ts
    * // Fetch zero or more TrendReports
    * const trendReports = await prisma.trendReport.findMany()
    * ```
    */
  get trendReport(): Prisma.TrendReportDelegate<ExtArgs>;

  /**
   * `prisma.adCampaign`: Exposes CRUD operations for the **AdCampaign** model.
    * Example usage:
    * ```ts
    * // Fetch zero or more AdCampaigns
    * const adCampaigns = await prisma.adCampaign.findMany()
    * ```
    */
  get adCampaign(): Prisma.AdCampaignDelegate<ExtArgs>;

  /**
   * `prisma.adSet`: Exposes CRUD operations for the **AdSet** model.
    * Example usage:
    * ```ts
    * // Fetch zero or more AdSets
    * const adSets = await prisma.adSet.findMany()
    * ```
    */
  get adSet(): Prisma.AdSetDelegate<ExtArgs>;

  /**
   * `prisma.ad`: Exposes CRUD operations for the **Ad** model.
    * Example usage:
    * ```ts
    * // Fetch zero or more Ads
    * const ads = await prisma.ad.findMany()
    * ```
    */
  get ad(): Prisma.AdDelegate<ExtArgs>;
}

export namespace Prisma {
  export import DMMF = runtime.DMMF

  export type PrismaPromise<T> = $Public.PrismaPromise<T>

  /**
   * Validator
   */
  export import validator = runtime.Public.validator

  /**
   * Prisma Errors
   */
  export import PrismaClientKnownRequestError = runtime.PrismaClientKnownRequestError
  export import PrismaClientUnknownRequestError = runtime.PrismaClientUnknownRequestError
  export import PrismaClientRustPanicError = runtime.PrismaClientRustPanicError
  export import PrismaClientInitializationError = runtime.PrismaClientInitializationError
  export import PrismaClientValidationError = runtime.PrismaClientValidationError
  export import NotFoundError = runtime.NotFoundError

  /**
   * Re-export of sql-template-tag
   */
  export import sql = runtime.sqltag
  export import empty = runtime.empty
  export import join = runtime.join
  export import raw = runtime.raw
  export import Sql = runtime.Sql



  /**
   * Decimal.js
   */
  export import Decimal = runtime.Decimal

  export type DecimalJsLike = runtime.DecimalJsLike

  /**
   * Metrics 
   */
  export type Metrics = runtime.Metrics
  export type Metric<T> = runtime.Metric<T>
  export type MetricHistogram = runtime.MetricHistogram
  export type MetricHistogramBucket = runtime.MetricHistogramBucket

  /**
  * Extensions
  */
  export import Extension = $Extensions.UserArgs
  export import getExtensionContext = runtime.Extensions.getExtensionContext
  export import Args = $Public.Args
  export import Payload = $Public.Payload
  export import Result = $Public.Result
  export import Exact = $Public.Exact

  /**
   * Prisma Client JS version: 5.22.0
   * Query Engine version: 605197351a3c8bdd595af2d2a9bc3025bca48ea2
   */
  export type PrismaVersion = {
    client: string
  }

  export const prismaVersion: PrismaVersion 

  /**
   * Utility Types
   */


  export import JsonObject = runtime.JsonObject
  export import JsonArray = runtime.JsonArray
  export import JsonValue = runtime.JsonValue
  export import InputJsonObject = runtime.InputJsonObject
  export import InputJsonArray = runtime.InputJsonArray
  export import InputJsonValue = runtime.InputJsonValue

  /**
   * Types of the values used to represent different kinds of `null` values when working with JSON fields.
   * 
   * @see https://www.prisma.io/docs/concepts/components/prisma-client/working-with-fields/working-with-json-fields#filtering-on-a-json-field
   */
  namespace NullTypes {
    /**
    * Type of `Prisma.DbNull`.
    * 
    * You cannot use other instances of this class. Please use the `Prisma.DbNull` value.
    * 
    * @see https://www.prisma.io/docs/concepts/components/prisma-client/working-with-fields/working-with-json-fields#filtering-on-a-json-field
    */
    class DbNull {
      private DbNull: never
      private constructor()
    }

    /**
    * Type of `Prisma.JsonNull`.
    * 
    * You cannot use other instances of this class. Please use the `Prisma.JsonNull` value.
    * 
    * @see https://www.prisma.io/docs/concepts/components/prisma-client/working-with-fields/working-with-json-fields#filtering-on-a-json-field
    */
    class JsonNull {
      private JsonNull: never
      private constructor()
    }

    /**
    * Type of `Prisma.AnyNull`.
    * 
    * You cannot use other instances of this class. Please use the `Prisma.AnyNull` value.
    * 
    * @see https://www.prisma.io/docs/concepts/components/prisma-client/working-with-fields/working-with-json-fields#filtering-on-a-json-field
    */
    class AnyNull {
      private AnyNull: never
      private constructor()
    }
  }

  /**
   * Helper for filtering JSON entries that have `null` on the database (empty on the db)
   * 
   * @see https://www.prisma.io/docs/concepts/components/prisma-client/working-with-fields/working-with-json-fields#filtering-on-a-json-field
   */
  export const DbNull: NullTypes.DbNull

  /**
   * Helper for filtering JSON entries that have JSON `null` values (not empty on the db)
   * 
   * @see https://www.prisma.io/docs/concepts/components/prisma-client/working-with-fields/working-with-json-fields#filtering-on-a-json-field
   */
  export const JsonNull: NullTypes.JsonNull

  /**
   * Helper for filtering JSON entries that are `Prisma.DbNull` or `Prisma.JsonNull`
   * 
   * @see https://www.prisma.io/docs/concepts/components/prisma-client/working-with-fields/working-with-json-fields#filtering-on-a-json-field
   */
  export const AnyNull: NullTypes.AnyNull

  type SelectAndInclude = {
    select: any
    include: any
  }

  type SelectAndOmit = {
    select: any
    omit: any
  }

  /**
   * Get the type of the value, that the Promise holds.
   */
  export type PromiseType<T extends PromiseLike<any>> = T extends PromiseLike<infer U> ? U : T;

  /**
   * Get the return type of a function which returns a Promise.
   */
  export type PromiseReturnType<T extends (...args: any) => $Utils.JsPromise<any>> = PromiseType<ReturnType<T>>

  /**
   * From T, pick a set of properties whose keys are in the union K
   */
  type Prisma__Pick<T, K extends keyof T> = {
      [P in K]: T[P];
  };


  export type Enumerable<T> = T | Array<T>;

  export type RequiredKeys<T> = {
    [K in keyof T]-?: {} extends Prisma__Pick<T, K> ? never : K
  }[keyof T]

  export type TruthyKeys<T> = keyof {
    [K in keyof T as T[K] extends false | undefined | null ? never : K]: K
  }

  export type TrueKeys<T> = TruthyKeys<Prisma__Pick<T, RequiredKeys<T>>>

  /**
   * Subset
   * @desc From `T` pick properties that exist in `U`. Simple version of Intersection
   */
  export type Subset<T, U> = {
    [key in keyof T]: key extends keyof U ? T[key] : never;
  };

  /**
   * SelectSubset
   * @desc From `T` pick properties that exist in `U`. Simple version of Intersection.
   * Additionally, it validates, if both select and include are present. If the case, it errors.
   */
  export type SelectSubset<T, U> = {
    [key in keyof T]: key extends keyof U ? T[key] : never
  } &
    (T extends SelectAndInclude
      ? 'Please either choose `select` or `include`.'
      : T extends SelectAndOmit
        ? 'Please either choose `select` or `omit`.'
        : {})

  /**
   * Subset + Intersection
   * @desc From `T` pick properties that exist in `U` and intersect `K`
   */
  export type SubsetIntersection<T, U, K> = {
    [key in keyof T]: key extends keyof U ? T[key] : never
  } &
    K

  type Without<T, U> = { [P in Exclude<keyof T, keyof U>]?: never };

  /**
   * XOR is needed to have a real mutually exclusive union type
   * https://stackoverflow.com/questions/42123407/does-typescript-support-mutually-exclusive-types
   */
  type XOR<T, U> =
    T extends object ?
    U extends object ?
      (Without<T, U> & U) | (Without<U, T> & T)
    : U : T


  /**
   * Is T a Record?
   */
  type IsObject<T extends any> = T extends Array<any>
  ? False
  : T extends Date
  ? False
  : T extends Uint8Array
  ? False
  : T extends BigInt
  ? False
  : T extends object
  ? True
  : False


  /**
   * If it's T[], return T
   */
  export type UnEnumerate<T extends unknown> = T extends Array<infer U> ? U : T

  /**
   * From ts-toolbelt
   */

  type __Either<O extends object, K extends Key> = Omit<O, K> &
    {
      // Merge all but K
      [P in K]: Prisma__Pick<O, P & keyof O> // With K possibilities
    }[K]

  type EitherStrict<O extends object, K extends Key> = Strict<__Either<O, K>>

  type EitherLoose<O extends object, K extends Key> = ComputeRaw<__Either<O, K>>

  type _Either<
    O extends object,
    K extends Key,
    strict extends Boolean
  > = {
    1: EitherStrict<O, K>
    0: EitherLoose<O, K>
  }[strict]

  type Either<
    O extends object,
    K extends Key,
    strict extends Boolean = 1
  > = O extends unknown ? _Either<O, K, strict> : never

  export type Union = any

  type PatchUndefined<O extends object, O1 extends object> = {
    [K in keyof O]: O[K] extends undefined ? At<O1, K> : O[K]
  } & {}

  /** Helper Types for "Merge" **/
  export type IntersectOf<U extends Union> = (
    U extends unknown ? (k: U) => void : never
  ) extends (k: infer I) => void
    ? I
    : never

  export type Overwrite<O extends object, O1 extends object> = {
      [K in keyof O]: K extends keyof O1 ? O1[K] : O[K];
  } & {};

  type _Merge<U extends object> = IntersectOf<Overwrite<U, {
      [K in keyof U]-?: At<U, K>;
  }>>;

  type Key = string | number | symbol;
  type AtBasic<O extends object, K extends Key> = K extends keyof O ? O[K] : never;
  type AtStrict<O extends object, K extends Key> = O[K & keyof O];
  type AtLoose<O extends object, K extends Key> = O extends unknown ? AtStrict<O, K> : never;
  export type At<O extends object, K extends Key, strict extends Boolean = 1> = {
      1: AtStrict<O, K>;
      0: AtLoose<O, K>;
  }[strict];

  export type ComputeRaw<A extends any> = A extends Function ? A : {
    [K in keyof A]: A[K];
  } & {};

  export type OptionalFlat<O> = {
    [K in keyof O]?: O[K];
  } & {};

  type _Record<K extends keyof any, T> = {
    [P in K]: T;
  };

  // cause typescript not to expand types and preserve names
  type NoExpand<T> = T extends unknown ? T : never;

  // this type assumes the passed object is entirely optional
  type AtLeast<O extends object, K extends string> = NoExpand<
    O extends unknown
    ? | (K extends keyof O ? { [P in K]: O[P] } & O : O)
      | {[P in keyof O as P extends K ? K : never]-?: O[P]} & O
    : never>;

  type _Strict<U, _U = U> = U extends unknown ? U & OptionalFlat<_Record<Exclude<Keys<_U>, keyof U>, never>> : never;

  export type Strict<U extends object> = ComputeRaw<_Strict<U>>;
  /** End Helper Types for "Merge" **/

  export type Merge<U extends object> = ComputeRaw<_Merge<Strict<U>>>;

  /**
  A [[Boolean]]
  */
  export type Boolean = True | False

  // /**
  // 1
  // */
  export type True = 1

  /**
  0
  */
  export type False = 0

  export type Not<B extends Boolean> = {
    0: 1
    1: 0
  }[B]

  export type Extends<A1 extends any, A2 extends any> = [A1] extends [never]
    ? 0 // anything `never` is false
    : A1 extends A2
    ? 1
    : 0

  export type Has<U extends Union, U1 extends Union> = Not<
    Extends<Exclude<U1, U>, U1>
  >

  export type Or<B1 extends Boolean, B2 extends Boolean> = {
    0: {
      0: 0
      1: 1
    }
    1: {
      0: 1
      1: 1
    }
  }[B1][B2]

  export type Keys<U extends Union> = U extends unknown ? keyof U : never

  type Cast<A, B> = A extends B ? A : B;

  export const type: unique symbol;



  /**
   * Used by group by
   */

  export type GetScalarType<T, O> = O extends object ? {
    [P in keyof T]: P extends keyof O
      ? O[P]
      : never
  } : never

  type FieldPaths<
    T,
    U = Omit<T, '_avg' | '_sum' | '_count' | '_min' | '_max'>
  > = IsObject<T> extends True ? U : T

  type GetHavingFields<T> = {
    [K in keyof T]: Or<
      Or<Extends<'OR', K>, Extends<'AND', K>>,
      Extends<'NOT', K>
    > extends True
      ? // infer is only needed to not hit TS limit
        // based on the brilliant idea of Pierre-Antoine Mills
        // https://github.com/microsoft/TypeScript/issues/30188#issuecomment-478938437
        T[K] extends infer TK
        ? GetHavingFields<UnEnumerate<TK> extends object ? Merge<UnEnumerate<TK>> : never>
        : never
      : {} extends FieldPaths<T[K]>
      ? never
      : K
  }[keyof T]

  /**
   * Convert tuple to union
   */
  type _TupleToUnion<T> = T extends (infer E)[] ? E : never
  type TupleToUnion<K extends readonly any[]> = _TupleToUnion<K>
  type MaybeTupleToUnion<T> = T extends any[] ? TupleToUnion<T> : T

  /**
   * Like `Pick`, but additionally can also accept an array of keys
   */
  type PickEnumerable<T, K extends Enumerable<keyof T> | keyof T> = Prisma__Pick<T, MaybeTupleToUnion<K>>

  /**
   * Exclude all keys with underscores
   */
  type ExcludeUnderscoreKeys<T extends string> = T extends `_${string}` ? never : T


  export type FieldRef<Model, FieldType> = runtime.FieldRef<Model, FieldType>

  type FieldRefInputType<Model, FieldType> = Model extends never ? never : FieldRef<Model, FieldType>


  export const ModelName: {
    PlatformConnection: 'PlatformConnection',
    PublishJob: 'PublishJob',
    TrendReport: 'TrendReport',
    AdCampaign: 'AdCampaign',
    AdSet: 'AdSet',
    Ad: 'Ad'
  };

  export type ModelName = (typeof ModelName)[keyof typeof ModelName]


  export type Datasources = {
    db?: Datasource
  }

  interface TypeMapCb extends $Utils.Fn<{extArgs: $Extensions.InternalArgs, clientOptions: PrismaClientOptions }, $Utils.Record<string, any>> {
    returns: Prisma.TypeMap<this['params']['extArgs'], this['params']['clientOptions']>
  }

  export type TypeMap<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs, ClientOptions = {}> = {
    meta: {
      modelProps: "platformConnection" | "publishJob" | "trendReport" | "adCampaign" | "adSet" | "ad"
      txIsolationLevel: Prisma.TransactionIsolationLevel
    }
    model: {
      PlatformConnection: {
        payload: Prisma.$PlatformConnectionPayload<ExtArgs>
        fields: Prisma.PlatformConnectionFieldRefs
        operations: {
          findUnique: {
            args: Prisma.PlatformConnectionFindUniqueArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$PlatformConnectionPayload> | null
          }
          findUniqueOrThrow: {
            args: Prisma.PlatformConnectionFindUniqueOrThrowArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$PlatformConnectionPayload>
          }
          findFirst: {
            args: Prisma.PlatformConnectionFindFirstArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$PlatformConnectionPayload> | null
          }
          findFirstOrThrow: {
            args: Prisma.PlatformConnectionFindFirstOrThrowArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$PlatformConnectionPayload>
          }
          findMany: {
            args: Prisma.PlatformConnectionFindManyArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$PlatformConnectionPayload>[]
          }
          create: {
            args: Prisma.PlatformConnectionCreateArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$PlatformConnectionPayload>
          }
          createMany: {
            args: Prisma.PlatformConnectionCreateManyArgs<ExtArgs>
            result: BatchPayload
          }
          createManyAndReturn: {
            args: Prisma.PlatformConnectionCreateManyAndReturnArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$PlatformConnectionPayload>[]
          }
          delete: {
            args: Prisma.PlatformConnectionDeleteArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$PlatformConnectionPayload>
          }
          update: {
            args: Prisma.PlatformConnectionUpdateArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$PlatformConnectionPayload>
          }
          deleteMany: {
            args: Prisma.PlatformConnectionDeleteManyArgs<ExtArgs>
            result: BatchPayload
          }
          updateMany: {
            args: Prisma.PlatformConnectionUpdateManyArgs<ExtArgs>
            result: BatchPayload
          }
          upsert: {
            args: Prisma.PlatformConnectionUpsertArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$PlatformConnectionPayload>
          }
          aggregate: {
            args: Prisma.PlatformConnectionAggregateArgs<ExtArgs>
            result: $Utils.Optional<AggregatePlatformConnection>
          }
          groupBy: {
            args: Prisma.PlatformConnectionGroupByArgs<ExtArgs>
            result: $Utils.Optional<PlatformConnectionGroupByOutputType>[]
          }
          count: {
            args: Prisma.PlatformConnectionCountArgs<ExtArgs>
            result: $Utils.Optional<PlatformConnectionCountAggregateOutputType> | number
          }
        }
      }
      PublishJob: {
        payload: Prisma.$PublishJobPayload<ExtArgs>
        fields: Prisma.PublishJobFieldRefs
        operations: {
          findUnique: {
            args: Prisma.PublishJobFindUniqueArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$PublishJobPayload> | null
          }
          findUniqueOrThrow: {
            args: Prisma.PublishJobFindUniqueOrThrowArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$PublishJobPayload>
          }
          findFirst: {
            args: Prisma.PublishJobFindFirstArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$PublishJobPayload> | null
          }
          findFirstOrThrow: {
            args: Prisma.PublishJobFindFirstOrThrowArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$PublishJobPayload>
          }
          findMany: {
            args: Prisma.PublishJobFindManyArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$PublishJobPayload>[]
          }
          create: {
            args: Prisma.PublishJobCreateArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$PublishJobPayload>
          }
          createMany: {
            args: Prisma.PublishJobCreateManyArgs<ExtArgs>
            result: BatchPayload
          }
          createManyAndReturn: {
            args: Prisma.PublishJobCreateManyAndReturnArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$PublishJobPayload>[]
          }
          delete: {
            args: Prisma.PublishJobDeleteArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$PublishJobPayload>
          }
          update: {
            args: Prisma.PublishJobUpdateArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$PublishJobPayload>
          }
          deleteMany: {
            args: Prisma.PublishJobDeleteManyArgs<ExtArgs>
            result: BatchPayload
          }
          updateMany: {
            args: Prisma.PublishJobUpdateManyArgs<ExtArgs>
            result: BatchPayload
          }
          upsert: {
            args: Prisma.PublishJobUpsertArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$PublishJobPayload>
          }
          aggregate: {
            args: Prisma.PublishJobAggregateArgs<ExtArgs>
            result: $Utils.Optional<AggregatePublishJob>
          }
          groupBy: {
            args: Prisma.PublishJobGroupByArgs<ExtArgs>
            result: $Utils.Optional<PublishJobGroupByOutputType>[]
          }
          count: {
            args: Prisma.PublishJobCountArgs<ExtArgs>
            result: $Utils.Optional<PublishJobCountAggregateOutputType> | number
          }
        }
      }
      TrendReport: {
        payload: Prisma.$TrendReportPayload<ExtArgs>
        fields: Prisma.TrendReportFieldRefs
        operations: {
          findUnique: {
            args: Prisma.TrendReportFindUniqueArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$TrendReportPayload> | null
          }
          findUniqueOrThrow: {
            args: Prisma.TrendReportFindUniqueOrThrowArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$TrendReportPayload>
          }
          findFirst: {
            args: Prisma.TrendReportFindFirstArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$TrendReportPayload> | null
          }
          findFirstOrThrow: {
            args: Prisma.TrendReportFindFirstOrThrowArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$TrendReportPayload>
          }
          findMany: {
            args: Prisma.TrendReportFindManyArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$TrendReportPayload>[]
          }
          create: {
            args: Prisma.TrendReportCreateArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$TrendReportPayload>
          }
          createMany: {
            args: Prisma.TrendReportCreateManyArgs<ExtArgs>
            result: BatchPayload
          }
          createManyAndReturn: {
            args: Prisma.TrendReportCreateManyAndReturnArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$TrendReportPayload>[]
          }
          delete: {
            args: Prisma.TrendReportDeleteArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$TrendReportPayload>
          }
          update: {
            args: Prisma.TrendReportUpdateArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$TrendReportPayload>
          }
          deleteMany: {
            args: Prisma.TrendReportDeleteManyArgs<ExtArgs>
            result: BatchPayload
          }
          updateMany: {
            args: Prisma.TrendReportUpdateManyArgs<ExtArgs>
            result: BatchPayload
          }
          upsert: {
            args: Prisma.TrendReportUpsertArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$TrendReportPayload>
          }
          aggregate: {
            args: Prisma.TrendReportAggregateArgs<ExtArgs>
            result: $Utils.Optional<AggregateTrendReport>
          }
          groupBy: {
            args: Prisma.TrendReportGroupByArgs<ExtArgs>
            result: $Utils.Optional<TrendReportGroupByOutputType>[]
          }
          count: {
            args: Prisma.TrendReportCountArgs<ExtArgs>
            result: $Utils.Optional<TrendReportCountAggregateOutputType> | number
          }
        }
      }
      AdCampaign: {
        payload: Prisma.$AdCampaignPayload<ExtArgs>
        fields: Prisma.AdCampaignFieldRefs
        operations: {
          findUnique: {
            args: Prisma.AdCampaignFindUniqueArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$AdCampaignPayload> | null
          }
          findUniqueOrThrow: {
            args: Prisma.AdCampaignFindUniqueOrThrowArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$AdCampaignPayload>
          }
          findFirst: {
            args: Prisma.AdCampaignFindFirstArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$AdCampaignPayload> | null
          }
          findFirstOrThrow: {
            args: Prisma.AdCampaignFindFirstOrThrowArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$AdCampaignPayload>
          }
          findMany: {
            args: Prisma.AdCampaignFindManyArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$AdCampaignPayload>[]
          }
          create: {
            args: Prisma.AdCampaignCreateArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$AdCampaignPayload>
          }
          createMany: {
            args: Prisma.AdCampaignCreateManyArgs<ExtArgs>
            result: BatchPayload
          }
          createManyAndReturn: {
            args: Prisma.AdCampaignCreateManyAndReturnArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$AdCampaignPayload>[]
          }
          delete: {
            args: Prisma.AdCampaignDeleteArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$AdCampaignPayload>
          }
          update: {
            args: Prisma.AdCampaignUpdateArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$AdCampaignPayload>
          }
          deleteMany: {
            args: Prisma.AdCampaignDeleteManyArgs<ExtArgs>
            result: BatchPayload
          }
          updateMany: {
            args: Prisma.AdCampaignUpdateManyArgs<ExtArgs>
            result: BatchPayload
          }
          upsert: {
            args: Prisma.AdCampaignUpsertArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$AdCampaignPayload>
          }
          aggregate: {
            args: Prisma.AdCampaignAggregateArgs<ExtArgs>
            result: $Utils.Optional<AggregateAdCampaign>
          }
          groupBy: {
            args: Prisma.AdCampaignGroupByArgs<ExtArgs>
            result: $Utils.Optional<AdCampaignGroupByOutputType>[]
          }
          count: {
            args: Prisma.AdCampaignCountArgs<ExtArgs>
            result: $Utils.Optional<AdCampaignCountAggregateOutputType> | number
          }
        }
      }
      AdSet: {
        payload: Prisma.$AdSetPayload<ExtArgs>
        fields: Prisma.AdSetFieldRefs
        operations: {
          findUnique: {
            args: Prisma.AdSetFindUniqueArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$AdSetPayload> | null
          }
          findUniqueOrThrow: {
            args: Prisma.AdSetFindUniqueOrThrowArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$AdSetPayload>
          }
          findFirst: {
            args: Prisma.AdSetFindFirstArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$AdSetPayload> | null
          }
          findFirstOrThrow: {
            args: Prisma.AdSetFindFirstOrThrowArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$AdSetPayload>
          }
          findMany: {
            args: Prisma.AdSetFindManyArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$AdSetPayload>[]
          }
          create: {
            args: Prisma.AdSetCreateArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$AdSetPayload>
          }
          createMany: {
            args: Prisma.AdSetCreateManyArgs<ExtArgs>
            result: BatchPayload
          }
          createManyAndReturn: {
            args: Prisma.AdSetCreateManyAndReturnArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$AdSetPayload>[]
          }
          delete: {
            args: Prisma.AdSetDeleteArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$AdSetPayload>
          }
          update: {
            args: Prisma.AdSetUpdateArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$AdSetPayload>
          }
          deleteMany: {
            args: Prisma.AdSetDeleteManyArgs<ExtArgs>
            result: BatchPayload
          }
          updateMany: {
            args: Prisma.AdSetUpdateManyArgs<ExtArgs>
            result: BatchPayload
          }
          upsert: {
            args: Prisma.AdSetUpsertArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$AdSetPayload>
          }
          aggregate: {
            args: Prisma.AdSetAggregateArgs<ExtArgs>
            result: $Utils.Optional<AggregateAdSet>
          }
          groupBy: {
            args: Prisma.AdSetGroupByArgs<ExtArgs>
            result: $Utils.Optional<AdSetGroupByOutputType>[]
          }
          count: {
            args: Prisma.AdSetCountArgs<ExtArgs>
            result: $Utils.Optional<AdSetCountAggregateOutputType> | number
          }
        }
      }
      Ad: {
        payload: Prisma.$AdPayload<ExtArgs>
        fields: Prisma.AdFieldRefs
        operations: {
          findUnique: {
            args: Prisma.AdFindUniqueArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$AdPayload> | null
          }
          findUniqueOrThrow: {
            args: Prisma.AdFindUniqueOrThrowArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$AdPayload>
          }
          findFirst: {
            args: Prisma.AdFindFirstArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$AdPayload> | null
          }
          findFirstOrThrow: {
            args: Prisma.AdFindFirstOrThrowArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$AdPayload>
          }
          findMany: {
            args: Prisma.AdFindManyArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$AdPayload>[]
          }
          create: {
            args: Prisma.AdCreateArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$AdPayload>
          }
          createMany: {
            args: Prisma.AdCreateManyArgs<ExtArgs>
            result: BatchPayload
          }
          createManyAndReturn: {
            args: Prisma.AdCreateManyAndReturnArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$AdPayload>[]
          }
          delete: {
            args: Prisma.AdDeleteArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$AdPayload>
          }
          update: {
            args: Prisma.AdUpdateArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$AdPayload>
          }
          deleteMany: {
            args: Prisma.AdDeleteManyArgs<ExtArgs>
            result: BatchPayload
          }
          updateMany: {
            args: Prisma.AdUpdateManyArgs<ExtArgs>
            result: BatchPayload
          }
          upsert: {
            args: Prisma.AdUpsertArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$AdPayload>
          }
          aggregate: {
            args: Prisma.AdAggregateArgs<ExtArgs>
            result: $Utils.Optional<AggregateAd>
          }
          groupBy: {
            args: Prisma.AdGroupByArgs<ExtArgs>
            result: $Utils.Optional<AdGroupByOutputType>[]
          }
          count: {
            args: Prisma.AdCountArgs<ExtArgs>
            result: $Utils.Optional<AdCountAggregateOutputType> | number
          }
        }
      }
    }
  } & {
    other: {
      payload: any
      operations: {
        $executeRaw: {
          args: [query: TemplateStringsArray | Prisma.Sql, ...values: any[]],
          result: any
        }
        $executeRawUnsafe: {
          args: [query: string, ...values: any[]],
          result: any
        }
        $queryRaw: {
          args: [query: TemplateStringsArray | Prisma.Sql, ...values: any[]],
          result: any
        }
        $queryRawUnsafe: {
          args: [query: string, ...values: any[]],
          result: any
        }
      }
    }
  }
  export const defineExtension: $Extensions.ExtendsHook<"define", Prisma.TypeMapCb, $Extensions.DefaultArgs>
  export type DefaultPrismaClient = PrismaClient
  export type ErrorFormat = 'pretty' | 'colorless' | 'minimal'
  export interface PrismaClientOptions {
    /**
     * Overwrites the datasource url from your schema.prisma file
     */
    datasources?: Datasources
    /**
     * Overwrites the datasource url from your schema.prisma file
     */
    datasourceUrl?: string
    /**
     * @default "colorless"
     */
    errorFormat?: ErrorFormat
    /**
     * @example
     * ```
     * // Defaults to stdout
     * log: ['query', 'info', 'warn', 'error']
     * 
     * // Emit as events
     * log: [
     *   { emit: 'stdout', level: 'query' },
     *   { emit: 'stdout', level: 'info' },
     *   { emit: 'stdout', level: 'warn' }
     *   { emit: 'stdout', level: 'error' }
     * ]
     * ```
     * Read more in our [docs](https://www.prisma.io/docs/reference/tools-and-interfaces/prisma-client/logging#the-log-option).
     */
    log?: (LogLevel | LogDefinition)[]
    /**
     * The default values for transactionOptions
     * maxWait ?= 2000
     * timeout ?= 5000
     */
    transactionOptions?: {
      maxWait?: number
      timeout?: number
      isolationLevel?: Prisma.TransactionIsolationLevel
    }
  }


  /* Types for Logging */
  export type LogLevel = 'info' | 'query' | 'warn' | 'error'
  export type LogDefinition = {
    level: LogLevel
    emit: 'stdout' | 'event'
  }

  export type GetLogType<T extends LogLevel | LogDefinition> = T extends LogDefinition ? T['emit'] extends 'event' ? T['level'] : never : never
  export type GetEvents<T extends any> = T extends Array<LogLevel | LogDefinition> ?
    GetLogType<T[0]> | GetLogType<T[1]> | GetLogType<T[2]> | GetLogType<T[3]>
    : never

  export type QueryEvent = {
    timestamp: Date
    query: string
    params: string
    duration: number
    target: string
  }

  export type LogEvent = {
    timestamp: Date
    message: string
    target: string
  }
  /* End Types for Logging */


  export type PrismaAction =
    | 'findUnique'
    | 'findUniqueOrThrow'
    | 'findMany'
    | 'findFirst'
    | 'findFirstOrThrow'
    | 'create'
    | 'createMany'
    | 'createManyAndReturn'
    | 'update'
    | 'updateMany'
    | 'upsert'
    | 'delete'
    | 'deleteMany'
    | 'executeRaw'
    | 'queryRaw'
    | 'aggregate'
    | 'count'
    | 'runCommandRaw'
    | 'findRaw'
    | 'groupBy'

  /**
   * These options are being passed into the middleware as "params"
   */
  export type MiddlewareParams = {
    model?: ModelName
    action: PrismaAction
    args: any
    dataPath: string[]
    runInTransaction: boolean
  }

  /**
   * The `T` type makes sure, that the `return proceed` is not forgotten in the middleware implementation
   */
  export type Middleware<T = any> = (
    params: MiddlewareParams,
    next: (params: MiddlewareParams) => $Utils.JsPromise<T>,
  ) => $Utils.JsPromise<T>

  // tested in getLogLevel.test.ts
  export function getLogLevel(log: Array<LogLevel | LogDefinition>): LogLevel | undefined;

  /**
   * `PrismaClient` proxy available in interactive transactions.
   */
  export type TransactionClient = Omit<Prisma.DefaultPrismaClient, runtime.ITXClientDenyList>

  export type Datasource = {
    url?: string
  }

  /**
   * Count Types
   */


  /**
   * Count Type PlatformConnectionCountOutputType
   */

  export type PlatformConnectionCountOutputType = {
    publishJobs: number
    adCampaigns: number
  }

  export type PlatformConnectionCountOutputTypeSelect<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    publishJobs?: boolean | PlatformConnectionCountOutputTypeCountPublishJobsArgs
    adCampaigns?: boolean | PlatformConnectionCountOutputTypeCountAdCampaignsArgs
  }

  // Custom InputTypes
  /**
   * PlatformConnectionCountOutputType without action
   */
  export type PlatformConnectionCountOutputTypeDefaultArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the PlatformConnectionCountOutputType
     */
    select?: PlatformConnectionCountOutputTypeSelect<ExtArgs> | null
  }

  /**
   * PlatformConnectionCountOutputType without action
   */
  export type PlatformConnectionCountOutputTypeCountPublishJobsArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    where?: PublishJobWhereInput
  }

  /**
   * PlatformConnectionCountOutputType without action
   */
  export type PlatformConnectionCountOutputTypeCountAdCampaignsArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    where?: AdCampaignWhereInput
  }


  /**
   * Count Type AdCampaignCountOutputType
   */

  export type AdCampaignCountOutputType = {
    adSets: number
  }

  export type AdCampaignCountOutputTypeSelect<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    adSets?: boolean | AdCampaignCountOutputTypeCountAdSetsArgs
  }

  // Custom InputTypes
  /**
   * AdCampaignCountOutputType without action
   */
  export type AdCampaignCountOutputTypeDefaultArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the AdCampaignCountOutputType
     */
    select?: AdCampaignCountOutputTypeSelect<ExtArgs> | null
  }

  /**
   * AdCampaignCountOutputType without action
   */
  export type AdCampaignCountOutputTypeCountAdSetsArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    where?: AdSetWhereInput
  }


  /**
   * Count Type AdSetCountOutputType
   */

  export type AdSetCountOutputType = {
    ads: number
  }

  export type AdSetCountOutputTypeSelect<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    ads?: boolean | AdSetCountOutputTypeCountAdsArgs
  }

  // Custom InputTypes
  /**
   * AdSetCountOutputType without action
   */
  export type AdSetCountOutputTypeDefaultArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the AdSetCountOutputType
     */
    select?: AdSetCountOutputTypeSelect<ExtArgs> | null
  }

  /**
   * AdSetCountOutputType without action
   */
  export type AdSetCountOutputTypeCountAdsArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    where?: AdWhereInput
  }


  /**
   * Models
   */

  /**
   * Model PlatformConnection
   */

  export type AggregatePlatformConnection = {
    _count: PlatformConnectionCountAggregateOutputType | null
    _min: PlatformConnectionMinAggregateOutputType | null
    _max: PlatformConnectionMaxAggregateOutputType | null
  }

  export type PlatformConnectionMinAggregateOutputType = {
    id: string | null
    clientId: string | null
    agencyId: string | null
    platform: string | null
    accountName: string | null
    accountHandle: string | null
    platformUserId: string | null
    accessToken: string | null
    refreshToken: string | null
    tokenExpiresAt: Date | null
    isActive: boolean | null
    createdAt: Date | null
    updatedAt: Date | null
  }

  export type PlatformConnectionMaxAggregateOutputType = {
    id: string | null
    clientId: string | null
    agencyId: string | null
    platform: string | null
    accountName: string | null
    accountHandle: string | null
    platformUserId: string | null
    accessToken: string | null
    refreshToken: string | null
    tokenExpiresAt: Date | null
    isActive: boolean | null
    createdAt: Date | null
    updatedAt: Date | null
  }

  export type PlatformConnectionCountAggregateOutputType = {
    id: number
    clientId: number
    agencyId: number
    platform: number
    accountName: number
    accountHandle: number
    platformUserId: number
    accessToken: number
    refreshToken: number
    tokenExpiresAt: number
    scopes: number
    isActive: number
    metadata: number
    createdAt: number
    updatedAt: number
    _all: number
  }


  export type PlatformConnectionMinAggregateInputType = {
    id?: true
    clientId?: true
    agencyId?: true
    platform?: true
    accountName?: true
    accountHandle?: true
    platformUserId?: true
    accessToken?: true
    refreshToken?: true
    tokenExpiresAt?: true
    isActive?: true
    createdAt?: true
    updatedAt?: true
  }

  export type PlatformConnectionMaxAggregateInputType = {
    id?: true
    clientId?: true
    agencyId?: true
    platform?: true
    accountName?: true
    accountHandle?: true
    platformUserId?: true
    accessToken?: true
    refreshToken?: true
    tokenExpiresAt?: true
    isActive?: true
    createdAt?: true
    updatedAt?: true
  }

  export type PlatformConnectionCountAggregateInputType = {
    id?: true
    clientId?: true
    agencyId?: true
    platform?: true
    accountName?: true
    accountHandle?: true
    platformUserId?: true
    accessToken?: true
    refreshToken?: true
    tokenExpiresAt?: true
    scopes?: true
    isActive?: true
    metadata?: true
    createdAt?: true
    updatedAt?: true
    _all?: true
  }

  export type PlatformConnectionAggregateArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Filter which PlatformConnection to aggregate.
     */
    where?: PlatformConnectionWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of PlatformConnections to fetch.
     */
    orderBy?: PlatformConnectionOrderByWithRelationInput | PlatformConnectionOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the start position
     */
    cursor?: PlatformConnectionWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` PlatformConnections from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` PlatformConnections.
     */
    skip?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Count returned PlatformConnections
    **/
    _count?: true | PlatformConnectionCountAggregateInputType
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Select which fields to find the minimum value
    **/
    _min?: PlatformConnectionMinAggregateInputType
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Select which fields to find the maximum value
    **/
    _max?: PlatformConnectionMaxAggregateInputType
  }

  export type GetPlatformConnectionAggregateType<T extends PlatformConnectionAggregateArgs> = {
        [P in keyof T & keyof AggregatePlatformConnection]: P extends '_count' | 'count'
      ? T[P] extends true
        ? number
        : GetScalarType<T[P], AggregatePlatformConnection[P]>
      : GetScalarType<T[P], AggregatePlatformConnection[P]>
  }




  export type PlatformConnectionGroupByArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    where?: PlatformConnectionWhereInput
    orderBy?: PlatformConnectionOrderByWithAggregationInput | PlatformConnectionOrderByWithAggregationInput[]
    by: PlatformConnectionScalarFieldEnum[] | PlatformConnectionScalarFieldEnum
    having?: PlatformConnectionScalarWhereWithAggregatesInput
    take?: number
    skip?: number
    _count?: PlatformConnectionCountAggregateInputType | true
    _min?: PlatformConnectionMinAggregateInputType
    _max?: PlatformConnectionMaxAggregateInputType
  }

  export type PlatformConnectionGroupByOutputType = {
    id: string
    clientId: string
    agencyId: string
    platform: string
    accountName: string
    accountHandle: string
    platformUserId: string
    accessToken: string
    refreshToken: string | null
    tokenExpiresAt: Date | null
    scopes: string[]
    isActive: boolean
    metadata: JsonValue | null
    createdAt: Date
    updatedAt: Date
    _count: PlatformConnectionCountAggregateOutputType | null
    _min: PlatformConnectionMinAggregateOutputType | null
    _max: PlatformConnectionMaxAggregateOutputType | null
  }

  type GetPlatformConnectionGroupByPayload<T extends PlatformConnectionGroupByArgs> = Prisma.PrismaPromise<
    Array<
      PickEnumerable<PlatformConnectionGroupByOutputType, T['by']> &
        {
          [P in ((keyof T) & (keyof PlatformConnectionGroupByOutputType))]: P extends '_count'
            ? T[P] extends boolean
              ? number
              : GetScalarType<T[P], PlatformConnectionGroupByOutputType[P]>
            : GetScalarType<T[P], PlatformConnectionGroupByOutputType[P]>
        }
      >
    >


  export type PlatformConnectionSelect<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetSelect<{
    id?: boolean
    clientId?: boolean
    agencyId?: boolean
    platform?: boolean
    accountName?: boolean
    accountHandle?: boolean
    platformUserId?: boolean
    accessToken?: boolean
    refreshToken?: boolean
    tokenExpiresAt?: boolean
    scopes?: boolean
    isActive?: boolean
    metadata?: boolean
    createdAt?: boolean
    updatedAt?: boolean
    publishJobs?: boolean | PlatformConnection$publishJobsArgs<ExtArgs>
    adCampaigns?: boolean | PlatformConnection$adCampaignsArgs<ExtArgs>
    _count?: boolean | PlatformConnectionCountOutputTypeDefaultArgs<ExtArgs>
  }, ExtArgs["result"]["platformConnection"]>

  export type PlatformConnectionSelectCreateManyAndReturn<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetSelect<{
    id?: boolean
    clientId?: boolean
    agencyId?: boolean
    platform?: boolean
    accountName?: boolean
    accountHandle?: boolean
    platformUserId?: boolean
    accessToken?: boolean
    refreshToken?: boolean
    tokenExpiresAt?: boolean
    scopes?: boolean
    isActive?: boolean
    metadata?: boolean
    createdAt?: boolean
    updatedAt?: boolean
  }, ExtArgs["result"]["platformConnection"]>

  export type PlatformConnectionSelectScalar = {
    id?: boolean
    clientId?: boolean
    agencyId?: boolean
    platform?: boolean
    accountName?: boolean
    accountHandle?: boolean
    platformUserId?: boolean
    accessToken?: boolean
    refreshToken?: boolean
    tokenExpiresAt?: boolean
    scopes?: boolean
    isActive?: boolean
    metadata?: boolean
    createdAt?: boolean
    updatedAt?: boolean
  }

  export type PlatformConnectionInclude<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    publishJobs?: boolean | PlatformConnection$publishJobsArgs<ExtArgs>
    adCampaigns?: boolean | PlatformConnection$adCampaignsArgs<ExtArgs>
    _count?: boolean | PlatformConnectionCountOutputTypeDefaultArgs<ExtArgs>
  }
  export type PlatformConnectionIncludeCreateManyAndReturn<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {}

  export type $PlatformConnectionPayload<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    name: "PlatformConnection"
    objects: {
      publishJobs: Prisma.$PublishJobPayload<ExtArgs>[]
      adCampaigns: Prisma.$AdCampaignPayload<ExtArgs>[]
    }
    scalars: $Extensions.GetPayloadResult<{
      id: string
      clientId: string
      agencyId: string
      platform: string
      accountName: string
      accountHandle: string
      platformUserId: string
      accessToken: string
      refreshToken: string | null
      tokenExpiresAt: Date | null
      scopes: string[]
      isActive: boolean
      metadata: Prisma.JsonValue | null
      createdAt: Date
      updatedAt: Date
    }, ExtArgs["result"]["platformConnection"]>
    composites: {}
  }

  type PlatformConnectionGetPayload<S extends boolean | null | undefined | PlatformConnectionDefaultArgs> = $Result.GetResult<Prisma.$PlatformConnectionPayload, S>

  type PlatformConnectionCountArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = 
    Omit<PlatformConnectionFindManyArgs, 'select' | 'include' | 'distinct'> & {
      select?: PlatformConnectionCountAggregateInputType | true
    }

  export interface PlatformConnectionDelegate<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> {
    [K: symbol]: { types: Prisma.TypeMap<ExtArgs>['model']['PlatformConnection'], meta: { name: 'PlatformConnection' } }
    /**
     * Find zero or one PlatformConnection that matches the filter.
     * @param {PlatformConnectionFindUniqueArgs} args - Arguments to find a PlatformConnection
     * @example
     * // Get one PlatformConnection
     * const platformConnection = await prisma.platformConnection.findUnique({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findUnique<T extends PlatformConnectionFindUniqueArgs>(args: SelectSubset<T, PlatformConnectionFindUniqueArgs<ExtArgs>>): Prisma__PlatformConnectionClient<$Result.GetResult<Prisma.$PlatformConnectionPayload<ExtArgs>, T, "findUnique"> | null, null, ExtArgs>

    /**
     * Find one PlatformConnection that matches the filter or throw an error with `error.code='P2025'` 
     * if no matches were found.
     * @param {PlatformConnectionFindUniqueOrThrowArgs} args - Arguments to find a PlatformConnection
     * @example
     * // Get one PlatformConnection
     * const platformConnection = await prisma.platformConnection.findUniqueOrThrow({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findUniqueOrThrow<T extends PlatformConnectionFindUniqueOrThrowArgs>(args: SelectSubset<T, PlatformConnectionFindUniqueOrThrowArgs<ExtArgs>>): Prisma__PlatformConnectionClient<$Result.GetResult<Prisma.$PlatformConnectionPayload<ExtArgs>, T, "findUniqueOrThrow">, never, ExtArgs>

    /**
     * Find the first PlatformConnection that matches the filter.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {PlatformConnectionFindFirstArgs} args - Arguments to find a PlatformConnection
     * @example
     * // Get one PlatformConnection
     * const platformConnection = await prisma.platformConnection.findFirst({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findFirst<T extends PlatformConnectionFindFirstArgs>(args?: SelectSubset<T, PlatformConnectionFindFirstArgs<ExtArgs>>): Prisma__PlatformConnectionClient<$Result.GetResult<Prisma.$PlatformConnectionPayload<ExtArgs>, T, "findFirst"> | null, null, ExtArgs>

    /**
     * Find the first PlatformConnection that matches the filter or
     * throw `PrismaKnownClientError` with `P2025` code if no matches were found.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {PlatformConnectionFindFirstOrThrowArgs} args - Arguments to find a PlatformConnection
     * @example
     * // Get one PlatformConnection
     * const platformConnection = await prisma.platformConnection.findFirstOrThrow({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findFirstOrThrow<T extends PlatformConnectionFindFirstOrThrowArgs>(args?: SelectSubset<T, PlatformConnectionFindFirstOrThrowArgs<ExtArgs>>): Prisma__PlatformConnectionClient<$Result.GetResult<Prisma.$PlatformConnectionPayload<ExtArgs>, T, "findFirstOrThrow">, never, ExtArgs>

    /**
     * Find zero or more PlatformConnections that matches the filter.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {PlatformConnectionFindManyArgs} args - Arguments to filter and select certain fields only.
     * @example
     * // Get all PlatformConnections
     * const platformConnections = await prisma.platformConnection.findMany()
     * 
     * // Get first 10 PlatformConnections
     * const platformConnections = await prisma.platformConnection.findMany({ take: 10 })
     * 
     * // Only select the `id`
     * const platformConnectionWithIdOnly = await prisma.platformConnection.findMany({ select: { id: true } })
     * 
     */
    findMany<T extends PlatformConnectionFindManyArgs>(args?: SelectSubset<T, PlatformConnectionFindManyArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$PlatformConnectionPayload<ExtArgs>, T, "findMany">>

    /**
     * Create a PlatformConnection.
     * @param {PlatformConnectionCreateArgs} args - Arguments to create a PlatformConnection.
     * @example
     * // Create one PlatformConnection
     * const PlatformConnection = await prisma.platformConnection.create({
     *   data: {
     *     // ... data to create a PlatformConnection
     *   }
     * })
     * 
     */
    create<T extends PlatformConnectionCreateArgs>(args: SelectSubset<T, PlatformConnectionCreateArgs<ExtArgs>>): Prisma__PlatformConnectionClient<$Result.GetResult<Prisma.$PlatformConnectionPayload<ExtArgs>, T, "create">, never, ExtArgs>

    /**
     * Create many PlatformConnections.
     * @param {PlatformConnectionCreateManyArgs} args - Arguments to create many PlatformConnections.
     * @example
     * // Create many PlatformConnections
     * const platformConnection = await prisma.platformConnection.createMany({
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     *     
     */
    createMany<T extends PlatformConnectionCreateManyArgs>(args?: SelectSubset<T, PlatformConnectionCreateManyArgs<ExtArgs>>): Prisma.PrismaPromise<BatchPayload>

    /**
     * Create many PlatformConnections and returns the data saved in the database.
     * @param {PlatformConnectionCreateManyAndReturnArgs} args - Arguments to create many PlatformConnections.
     * @example
     * // Create many PlatformConnections
     * const platformConnection = await prisma.platformConnection.createManyAndReturn({
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * 
     * // Create many PlatformConnections and only return the `id`
     * const platformConnectionWithIdOnly = await prisma.platformConnection.createManyAndReturn({ 
     *   select: { id: true },
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * 
     */
    createManyAndReturn<T extends PlatformConnectionCreateManyAndReturnArgs>(args?: SelectSubset<T, PlatformConnectionCreateManyAndReturnArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$PlatformConnectionPayload<ExtArgs>, T, "createManyAndReturn">>

    /**
     * Delete a PlatformConnection.
     * @param {PlatformConnectionDeleteArgs} args - Arguments to delete one PlatformConnection.
     * @example
     * // Delete one PlatformConnection
     * const PlatformConnection = await prisma.platformConnection.delete({
     *   where: {
     *     // ... filter to delete one PlatformConnection
     *   }
     * })
     * 
     */
    delete<T extends PlatformConnectionDeleteArgs>(args: SelectSubset<T, PlatformConnectionDeleteArgs<ExtArgs>>): Prisma__PlatformConnectionClient<$Result.GetResult<Prisma.$PlatformConnectionPayload<ExtArgs>, T, "delete">, never, ExtArgs>

    /**
     * Update one PlatformConnection.
     * @param {PlatformConnectionUpdateArgs} args - Arguments to update one PlatformConnection.
     * @example
     * // Update one PlatformConnection
     * const platformConnection = await prisma.platformConnection.update({
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: {
     *     // ... provide data here
     *   }
     * })
     * 
     */
    update<T extends PlatformConnectionUpdateArgs>(args: SelectSubset<T, PlatformConnectionUpdateArgs<ExtArgs>>): Prisma__PlatformConnectionClient<$Result.GetResult<Prisma.$PlatformConnectionPayload<ExtArgs>, T, "update">, never, ExtArgs>

    /**
     * Delete zero or more PlatformConnections.
     * @param {PlatformConnectionDeleteManyArgs} args - Arguments to filter PlatformConnections to delete.
     * @example
     * // Delete a few PlatformConnections
     * const { count } = await prisma.platformConnection.deleteMany({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     * 
     */
    deleteMany<T extends PlatformConnectionDeleteManyArgs>(args?: SelectSubset<T, PlatformConnectionDeleteManyArgs<ExtArgs>>): Prisma.PrismaPromise<BatchPayload>

    /**
     * Update zero or more PlatformConnections.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {PlatformConnectionUpdateManyArgs} args - Arguments to update one or more rows.
     * @example
     * // Update many PlatformConnections
     * const platformConnection = await prisma.platformConnection.updateMany({
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: {
     *     // ... provide data here
     *   }
     * })
     * 
     */
    updateMany<T extends PlatformConnectionUpdateManyArgs>(args: SelectSubset<T, PlatformConnectionUpdateManyArgs<ExtArgs>>): Prisma.PrismaPromise<BatchPayload>

    /**
     * Create or update one PlatformConnection.
     * @param {PlatformConnectionUpsertArgs} args - Arguments to update or create a PlatformConnection.
     * @example
     * // Update or create a PlatformConnection
     * const platformConnection = await prisma.platformConnection.upsert({
     *   create: {
     *     // ... data to create a PlatformConnection
     *   },
     *   update: {
     *     // ... in case it already exists, update
     *   },
     *   where: {
     *     // ... the filter for the PlatformConnection we want to update
     *   }
     * })
     */
    upsert<T extends PlatformConnectionUpsertArgs>(args: SelectSubset<T, PlatformConnectionUpsertArgs<ExtArgs>>): Prisma__PlatformConnectionClient<$Result.GetResult<Prisma.$PlatformConnectionPayload<ExtArgs>, T, "upsert">, never, ExtArgs>


    /**
     * Count the number of PlatformConnections.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {PlatformConnectionCountArgs} args - Arguments to filter PlatformConnections to count.
     * @example
     * // Count the number of PlatformConnections
     * const count = await prisma.platformConnection.count({
     *   where: {
     *     // ... the filter for the PlatformConnections we want to count
     *   }
     * })
    **/
    count<T extends PlatformConnectionCountArgs>(
      args?: Subset<T, PlatformConnectionCountArgs>,
    ): Prisma.PrismaPromise<
      T extends $Utils.Record<'select', any>
        ? T['select'] extends true
          ? number
          : GetScalarType<T['select'], PlatformConnectionCountAggregateOutputType>
        : number
    >

    /**
     * Allows you to perform aggregations operations on a PlatformConnection.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {PlatformConnectionAggregateArgs} args - Select which aggregations you would like to apply and on what fields.
     * @example
     * // Ordered by age ascending
     * // Where email contains prisma.io
     * // Limited to the 10 users
     * const aggregations = await prisma.user.aggregate({
     *   _avg: {
     *     age: true,
     *   },
     *   where: {
     *     email: {
     *       contains: "prisma.io",
     *     },
     *   },
     *   orderBy: {
     *     age: "asc",
     *   },
     *   take: 10,
     * })
    **/
    aggregate<T extends PlatformConnectionAggregateArgs>(args: Subset<T, PlatformConnectionAggregateArgs>): Prisma.PrismaPromise<GetPlatformConnectionAggregateType<T>>

    /**
     * Group by PlatformConnection.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {PlatformConnectionGroupByArgs} args - Group by arguments.
     * @example
     * // Group by city, order by createdAt, get count
     * const result = await prisma.user.groupBy({
     *   by: ['city', 'createdAt'],
     *   orderBy: {
     *     createdAt: true
     *   },
     *   _count: {
     *     _all: true
     *   },
     * })
     * 
    **/
    groupBy<
      T extends PlatformConnectionGroupByArgs,
      HasSelectOrTake extends Or<
        Extends<'skip', Keys<T>>,
        Extends<'take', Keys<T>>
      >,
      OrderByArg extends True extends HasSelectOrTake
        ? { orderBy: PlatformConnectionGroupByArgs['orderBy'] }
        : { orderBy?: PlatformConnectionGroupByArgs['orderBy'] },
      OrderFields extends ExcludeUnderscoreKeys<Keys<MaybeTupleToUnion<T['orderBy']>>>,
      ByFields extends MaybeTupleToUnion<T['by']>,
      ByValid extends Has<ByFields, OrderFields>,
      HavingFields extends GetHavingFields<T['having']>,
      HavingValid extends Has<ByFields, HavingFields>,
      ByEmpty extends T['by'] extends never[] ? True : False,
      InputErrors extends ByEmpty extends True
      ? `Error: "by" must not be empty.`
      : HavingValid extends False
      ? {
          [P in HavingFields]: P extends ByFields
            ? never
            : P extends string
            ? `Error: Field "${P}" used in "having" needs to be provided in "by".`
            : [
                Error,
                'Field ',
                P,
                ` in "having" needs to be provided in "by"`,
              ]
        }[HavingFields]
      : 'take' extends Keys<T>
      ? 'orderBy' extends Keys<T>
        ? ByValid extends True
          ? {}
          : {
              [P in OrderFields]: P extends ByFields
                ? never
                : `Error: Field "${P}" in "orderBy" needs to be provided in "by"`
            }[OrderFields]
        : 'Error: If you provide "take", you also need to provide "orderBy"'
      : 'skip' extends Keys<T>
      ? 'orderBy' extends Keys<T>
        ? ByValid extends True
          ? {}
          : {
              [P in OrderFields]: P extends ByFields
                ? never
                : `Error: Field "${P}" in "orderBy" needs to be provided in "by"`
            }[OrderFields]
        : 'Error: If you provide "skip", you also need to provide "orderBy"'
      : ByValid extends True
      ? {}
      : {
          [P in OrderFields]: P extends ByFields
            ? never
            : `Error: Field "${P}" in "orderBy" needs to be provided in "by"`
        }[OrderFields]
    >(args: SubsetIntersection<T, PlatformConnectionGroupByArgs, OrderByArg> & InputErrors): {} extends InputErrors ? GetPlatformConnectionGroupByPayload<T> : Prisma.PrismaPromise<InputErrors>
  /**
   * Fields of the PlatformConnection model
   */
  readonly fields: PlatformConnectionFieldRefs;
  }

  /**
   * The delegate class that acts as a "Promise-like" for PlatformConnection.
   * Why is this prefixed with `Prisma__`?
   * Because we want to prevent naming conflicts as mentioned in
   * https://github.com/prisma/prisma-client-js/issues/707
   */
  export interface Prisma__PlatformConnectionClient<T, Null = never, ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> extends Prisma.PrismaPromise<T> {
    readonly [Symbol.toStringTag]: "PrismaPromise"
    publishJobs<T extends PlatformConnection$publishJobsArgs<ExtArgs> = {}>(args?: Subset<T, PlatformConnection$publishJobsArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$PublishJobPayload<ExtArgs>, T, "findMany"> | Null>
    adCampaigns<T extends PlatformConnection$adCampaignsArgs<ExtArgs> = {}>(args?: Subset<T, PlatformConnection$adCampaignsArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$AdCampaignPayload<ExtArgs>, T, "findMany"> | Null>
    /**
     * Attaches callbacks for the resolution and/or rejection of the Promise.
     * @param onfulfilled The callback to execute when the Promise is resolved.
     * @param onrejected The callback to execute when the Promise is rejected.
     * @returns A Promise for the completion of which ever callback is executed.
     */
    then<TResult1 = T, TResult2 = never>(onfulfilled?: ((value: T) => TResult1 | PromiseLike<TResult1>) | undefined | null, onrejected?: ((reason: any) => TResult2 | PromiseLike<TResult2>) | undefined | null): $Utils.JsPromise<TResult1 | TResult2>
    /**
     * Attaches a callback for only the rejection of the Promise.
     * @param onrejected The callback to execute when the Promise is rejected.
     * @returns A Promise for the completion of the callback.
     */
    catch<TResult = never>(onrejected?: ((reason: any) => TResult | PromiseLike<TResult>) | undefined | null): $Utils.JsPromise<T | TResult>
    /**
     * Attaches a callback that is invoked when the Promise is settled (fulfilled or rejected). The
     * resolved value cannot be modified from the callback.
     * @param onfinally The callback to execute when the Promise is settled (fulfilled or rejected).
     * @returns A Promise for the completion of the callback.
     */
    finally(onfinally?: (() => void) | undefined | null): $Utils.JsPromise<T>
  }




  /**
   * Fields of the PlatformConnection model
   */ 
  interface PlatformConnectionFieldRefs {
    readonly id: FieldRef<"PlatformConnection", 'String'>
    readonly clientId: FieldRef<"PlatformConnection", 'String'>
    readonly agencyId: FieldRef<"PlatformConnection", 'String'>
    readonly platform: FieldRef<"PlatformConnection", 'String'>
    readonly accountName: FieldRef<"PlatformConnection", 'String'>
    readonly accountHandle: FieldRef<"PlatformConnection", 'String'>
    readonly platformUserId: FieldRef<"PlatformConnection", 'String'>
    readonly accessToken: FieldRef<"PlatformConnection", 'String'>
    readonly refreshToken: FieldRef<"PlatformConnection", 'String'>
    readonly tokenExpiresAt: FieldRef<"PlatformConnection", 'DateTime'>
    readonly scopes: FieldRef<"PlatformConnection", 'String[]'>
    readonly isActive: FieldRef<"PlatformConnection", 'Boolean'>
    readonly metadata: FieldRef<"PlatformConnection", 'Json'>
    readonly createdAt: FieldRef<"PlatformConnection", 'DateTime'>
    readonly updatedAt: FieldRef<"PlatformConnection", 'DateTime'>
  }
    

  // Custom InputTypes
  /**
   * PlatformConnection findUnique
   */
  export type PlatformConnectionFindUniqueArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the PlatformConnection
     */
    select?: PlatformConnectionSelect<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: PlatformConnectionInclude<ExtArgs> | null
    /**
     * Filter, which PlatformConnection to fetch.
     */
    where: PlatformConnectionWhereUniqueInput
  }

  /**
   * PlatformConnection findUniqueOrThrow
   */
  export type PlatformConnectionFindUniqueOrThrowArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the PlatformConnection
     */
    select?: PlatformConnectionSelect<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: PlatformConnectionInclude<ExtArgs> | null
    /**
     * Filter, which PlatformConnection to fetch.
     */
    where: PlatformConnectionWhereUniqueInput
  }

  /**
   * PlatformConnection findFirst
   */
  export type PlatformConnectionFindFirstArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the PlatformConnection
     */
    select?: PlatformConnectionSelect<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: PlatformConnectionInclude<ExtArgs> | null
    /**
     * Filter, which PlatformConnection to fetch.
     */
    where?: PlatformConnectionWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of PlatformConnections to fetch.
     */
    orderBy?: PlatformConnectionOrderByWithRelationInput | PlatformConnectionOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the position for searching for PlatformConnections.
     */
    cursor?: PlatformConnectionWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` PlatformConnections from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` PlatformConnections.
     */
    skip?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/distinct Distinct Docs}
     * 
     * Filter by unique combinations of PlatformConnections.
     */
    distinct?: PlatformConnectionScalarFieldEnum | PlatformConnectionScalarFieldEnum[]
  }

  /**
   * PlatformConnection findFirstOrThrow
   */
  export type PlatformConnectionFindFirstOrThrowArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the PlatformConnection
     */
    select?: PlatformConnectionSelect<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: PlatformConnectionInclude<ExtArgs> | null
    /**
     * Filter, which PlatformConnection to fetch.
     */
    where?: PlatformConnectionWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of PlatformConnections to fetch.
     */
    orderBy?: PlatformConnectionOrderByWithRelationInput | PlatformConnectionOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the position for searching for PlatformConnections.
     */
    cursor?: PlatformConnectionWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` PlatformConnections from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` PlatformConnections.
     */
    skip?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/distinct Distinct Docs}
     * 
     * Filter by unique combinations of PlatformConnections.
     */
    distinct?: PlatformConnectionScalarFieldEnum | PlatformConnectionScalarFieldEnum[]
  }

  /**
   * PlatformConnection findMany
   */
  export type PlatformConnectionFindManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the PlatformConnection
     */
    select?: PlatformConnectionSelect<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: PlatformConnectionInclude<ExtArgs> | null
    /**
     * Filter, which PlatformConnections to fetch.
     */
    where?: PlatformConnectionWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of PlatformConnections to fetch.
     */
    orderBy?: PlatformConnectionOrderByWithRelationInput | PlatformConnectionOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the position for listing PlatformConnections.
     */
    cursor?: PlatformConnectionWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` PlatformConnections from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` PlatformConnections.
     */
    skip?: number
    distinct?: PlatformConnectionScalarFieldEnum | PlatformConnectionScalarFieldEnum[]
  }

  /**
   * PlatformConnection create
   */
  export type PlatformConnectionCreateArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the PlatformConnection
     */
    select?: PlatformConnectionSelect<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: PlatformConnectionInclude<ExtArgs> | null
    /**
     * The data needed to create a PlatformConnection.
     */
    data: XOR<PlatformConnectionCreateInput, PlatformConnectionUncheckedCreateInput>
  }

  /**
   * PlatformConnection createMany
   */
  export type PlatformConnectionCreateManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * The data used to create many PlatformConnections.
     */
    data: PlatformConnectionCreateManyInput | PlatformConnectionCreateManyInput[]
    skipDuplicates?: boolean
  }

  /**
   * PlatformConnection createManyAndReturn
   */
  export type PlatformConnectionCreateManyAndReturnArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the PlatformConnection
     */
    select?: PlatformConnectionSelectCreateManyAndReturn<ExtArgs> | null
    /**
     * The data used to create many PlatformConnections.
     */
    data: PlatformConnectionCreateManyInput | PlatformConnectionCreateManyInput[]
    skipDuplicates?: boolean
  }

  /**
   * PlatformConnection update
   */
  export type PlatformConnectionUpdateArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the PlatformConnection
     */
    select?: PlatformConnectionSelect<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: PlatformConnectionInclude<ExtArgs> | null
    /**
     * The data needed to update a PlatformConnection.
     */
    data: XOR<PlatformConnectionUpdateInput, PlatformConnectionUncheckedUpdateInput>
    /**
     * Choose, which PlatformConnection to update.
     */
    where: PlatformConnectionWhereUniqueInput
  }

  /**
   * PlatformConnection updateMany
   */
  export type PlatformConnectionUpdateManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * The data used to update PlatformConnections.
     */
    data: XOR<PlatformConnectionUpdateManyMutationInput, PlatformConnectionUncheckedUpdateManyInput>
    /**
     * Filter which PlatformConnections to update
     */
    where?: PlatformConnectionWhereInput
  }

  /**
   * PlatformConnection upsert
   */
  export type PlatformConnectionUpsertArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the PlatformConnection
     */
    select?: PlatformConnectionSelect<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: PlatformConnectionInclude<ExtArgs> | null
    /**
     * The filter to search for the PlatformConnection to update in case it exists.
     */
    where: PlatformConnectionWhereUniqueInput
    /**
     * In case the PlatformConnection found by the `where` argument doesn't exist, create a new PlatformConnection with this data.
     */
    create: XOR<PlatformConnectionCreateInput, PlatformConnectionUncheckedCreateInput>
    /**
     * In case the PlatformConnection was found with the provided `where` argument, update it with this data.
     */
    update: XOR<PlatformConnectionUpdateInput, PlatformConnectionUncheckedUpdateInput>
  }

  /**
   * PlatformConnection delete
   */
  export type PlatformConnectionDeleteArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the PlatformConnection
     */
    select?: PlatformConnectionSelect<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: PlatformConnectionInclude<ExtArgs> | null
    /**
     * Filter which PlatformConnection to delete.
     */
    where: PlatformConnectionWhereUniqueInput
  }

  /**
   * PlatformConnection deleteMany
   */
  export type PlatformConnectionDeleteManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Filter which PlatformConnections to delete
     */
    where?: PlatformConnectionWhereInput
  }

  /**
   * PlatformConnection.publishJobs
   */
  export type PlatformConnection$publishJobsArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the PublishJob
     */
    select?: PublishJobSelect<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: PublishJobInclude<ExtArgs> | null
    where?: PublishJobWhereInput
    orderBy?: PublishJobOrderByWithRelationInput | PublishJobOrderByWithRelationInput[]
    cursor?: PublishJobWhereUniqueInput
    take?: number
    skip?: number
    distinct?: PublishJobScalarFieldEnum | PublishJobScalarFieldEnum[]
  }

  /**
   * PlatformConnection.adCampaigns
   */
  export type PlatformConnection$adCampaignsArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the AdCampaign
     */
    select?: AdCampaignSelect<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: AdCampaignInclude<ExtArgs> | null
    where?: AdCampaignWhereInput
    orderBy?: AdCampaignOrderByWithRelationInput | AdCampaignOrderByWithRelationInput[]
    cursor?: AdCampaignWhereUniqueInput
    take?: number
    skip?: number
    distinct?: AdCampaignScalarFieldEnum | AdCampaignScalarFieldEnum[]
  }

  /**
   * PlatformConnection without action
   */
  export type PlatformConnectionDefaultArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the PlatformConnection
     */
    select?: PlatformConnectionSelect<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: PlatformConnectionInclude<ExtArgs> | null
  }


  /**
   * Model PublishJob
   */

  export type AggregatePublishJob = {
    _count: PublishJobCountAggregateOutputType | null
    _avg: PublishJobAvgAggregateOutputType | null
    _sum: PublishJobSumAggregateOutputType | null
    _min: PublishJobMinAggregateOutputType | null
    _max: PublishJobMaxAggregateOutputType | null
  }

  export type PublishJobAvgAggregateOutputType = {
    retryCount: number | null
  }

  export type PublishJobSumAggregateOutputType = {
    retryCount: number | null
  }

  export type PublishJobMinAggregateOutputType = {
    id: string | null
    clientId: string | null
    connectionId: string | null
    contentItemId: string | null
    platform: string | null
    status: string | null
    scheduledFor: Date | null
    publishedAt: Date | null
    platformPostId: string | null
    platformPostUrl: string | null
    error: string | null
    retryCount: number | null
    createdAt: Date | null
    updatedAt: Date | null
  }

  export type PublishJobMaxAggregateOutputType = {
    id: string | null
    clientId: string | null
    connectionId: string | null
    contentItemId: string | null
    platform: string | null
    status: string | null
    scheduledFor: Date | null
    publishedAt: Date | null
    platformPostId: string | null
    platformPostUrl: string | null
    error: string | null
    retryCount: number | null
    createdAt: Date | null
    updatedAt: Date | null
  }

  export type PublishJobCountAggregateOutputType = {
    id: number
    clientId: number
    connectionId: number
    contentItemId: number
    platform: number
    status: number
    scheduledFor: number
    publishedAt: number
    platformPostId: number
    platformPostUrl: number
    error: number
    retryCount: number
    createdAt: number
    updatedAt: number
    _all: number
  }


  export type PublishJobAvgAggregateInputType = {
    retryCount?: true
  }

  export type PublishJobSumAggregateInputType = {
    retryCount?: true
  }

  export type PublishJobMinAggregateInputType = {
    id?: true
    clientId?: true
    connectionId?: true
    contentItemId?: true
    platform?: true
    status?: true
    scheduledFor?: true
    publishedAt?: true
    platformPostId?: true
    platformPostUrl?: true
    error?: true
    retryCount?: true
    createdAt?: true
    updatedAt?: true
  }

  export type PublishJobMaxAggregateInputType = {
    id?: true
    clientId?: true
    connectionId?: true
    contentItemId?: true
    platform?: true
    status?: true
    scheduledFor?: true
    publishedAt?: true
    platformPostId?: true
    platformPostUrl?: true
    error?: true
    retryCount?: true
    createdAt?: true
    updatedAt?: true
  }

  export type PublishJobCountAggregateInputType = {
    id?: true
    clientId?: true
    connectionId?: true
    contentItemId?: true
    platform?: true
    status?: true
    scheduledFor?: true
    publishedAt?: true
    platformPostId?: true
    platformPostUrl?: true
    error?: true
    retryCount?: true
    createdAt?: true
    updatedAt?: true
    _all?: true
  }

  export type PublishJobAggregateArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Filter which PublishJob to aggregate.
     */
    where?: PublishJobWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of PublishJobs to fetch.
     */
    orderBy?: PublishJobOrderByWithRelationInput | PublishJobOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the start position
     */
    cursor?: PublishJobWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` PublishJobs from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` PublishJobs.
     */
    skip?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Count returned PublishJobs
    **/
    _count?: true | PublishJobCountAggregateInputType
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Select which fields to average
    **/
    _avg?: PublishJobAvgAggregateInputType
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Select which fields to sum
    **/
    _sum?: PublishJobSumAggregateInputType
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Select which fields to find the minimum value
    **/
    _min?: PublishJobMinAggregateInputType
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Select which fields to find the maximum value
    **/
    _max?: PublishJobMaxAggregateInputType
  }

  export type GetPublishJobAggregateType<T extends PublishJobAggregateArgs> = {
        [P in keyof T & keyof AggregatePublishJob]: P extends '_count' | 'count'
      ? T[P] extends true
        ? number
        : GetScalarType<T[P], AggregatePublishJob[P]>
      : GetScalarType<T[P], AggregatePublishJob[P]>
  }




  export type PublishJobGroupByArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    where?: PublishJobWhereInput
    orderBy?: PublishJobOrderByWithAggregationInput | PublishJobOrderByWithAggregationInput[]
    by: PublishJobScalarFieldEnum[] | PublishJobScalarFieldEnum
    having?: PublishJobScalarWhereWithAggregatesInput
    take?: number
    skip?: number
    _count?: PublishJobCountAggregateInputType | true
    _avg?: PublishJobAvgAggregateInputType
    _sum?: PublishJobSumAggregateInputType
    _min?: PublishJobMinAggregateInputType
    _max?: PublishJobMaxAggregateInputType
  }

  export type PublishJobGroupByOutputType = {
    id: string
    clientId: string
    connectionId: string
    contentItemId: string
    platform: string
    status: string
    scheduledFor: Date | null
    publishedAt: Date | null
    platformPostId: string | null
    platformPostUrl: string | null
    error: string | null
    retryCount: number
    createdAt: Date
    updatedAt: Date
    _count: PublishJobCountAggregateOutputType | null
    _avg: PublishJobAvgAggregateOutputType | null
    _sum: PublishJobSumAggregateOutputType | null
    _min: PublishJobMinAggregateOutputType | null
    _max: PublishJobMaxAggregateOutputType | null
  }

  type GetPublishJobGroupByPayload<T extends PublishJobGroupByArgs> = Prisma.PrismaPromise<
    Array<
      PickEnumerable<PublishJobGroupByOutputType, T['by']> &
        {
          [P in ((keyof T) & (keyof PublishJobGroupByOutputType))]: P extends '_count'
            ? T[P] extends boolean
              ? number
              : GetScalarType<T[P], PublishJobGroupByOutputType[P]>
            : GetScalarType<T[P], PublishJobGroupByOutputType[P]>
        }
      >
    >


  export type PublishJobSelect<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetSelect<{
    id?: boolean
    clientId?: boolean
    connectionId?: boolean
    contentItemId?: boolean
    platform?: boolean
    status?: boolean
    scheduledFor?: boolean
    publishedAt?: boolean
    platformPostId?: boolean
    platformPostUrl?: boolean
    error?: boolean
    retryCount?: boolean
    createdAt?: boolean
    updatedAt?: boolean
    connection?: boolean | PlatformConnectionDefaultArgs<ExtArgs>
  }, ExtArgs["result"]["publishJob"]>

  export type PublishJobSelectCreateManyAndReturn<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetSelect<{
    id?: boolean
    clientId?: boolean
    connectionId?: boolean
    contentItemId?: boolean
    platform?: boolean
    status?: boolean
    scheduledFor?: boolean
    publishedAt?: boolean
    platformPostId?: boolean
    platformPostUrl?: boolean
    error?: boolean
    retryCount?: boolean
    createdAt?: boolean
    updatedAt?: boolean
    connection?: boolean | PlatformConnectionDefaultArgs<ExtArgs>
  }, ExtArgs["result"]["publishJob"]>

  export type PublishJobSelectScalar = {
    id?: boolean
    clientId?: boolean
    connectionId?: boolean
    contentItemId?: boolean
    platform?: boolean
    status?: boolean
    scheduledFor?: boolean
    publishedAt?: boolean
    platformPostId?: boolean
    platformPostUrl?: boolean
    error?: boolean
    retryCount?: boolean
    createdAt?: boolean
    updatedAt?: boolean
  }

  export type PublishJobInclude<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    connection?: boolean | PlatformConnectionDefaultArgs<ExtArgs>
  }
  export type PublishJobIncludeCreateManyAndReturn<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    connection?: boolean | PlatformConnectionDefaultArgs<ExtArgs>
  }

  export type $PublishJobPayload<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    name: "PublishJob"
    objects: {
      connection: Prisma.$PlatformConnectionPayload<ExtArgs>
    }
    scalars: $Extensions.GetPayloadResult<{
      id: string
      clientId: string
      connectionId: string
      contentItemId: string
      platform: string
      status: string
      scheduledFor: Date | null
      publishedAt: Date | null
      platformPostId: string | null
      platformPostUrl: string | null
      error: string | null
      retryCount: number
      createdAt: Date
      updatedAt: Date
    }, ExtArgs["result"]["publishJob"]>
    composites: {}
  }

  type PublishJobGetPayload<S extends boolean | null | undefined | PublishJobDefaultArgs> = $Result.GetResult<Prisma.$PublishJobPayload, S>

  type PublishJobCountArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = 
    Omit<PublishJobFindManyArgs, 'select' | 'include' | 'distinct'> & {
      select?: PublishJobCountAggregateInputType | true
    }

  export interface PublishJobDelegate<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> {
    [K: symbol]: { types: Prisma.TypeMap<ExtArgs>['model']['PublishJob'], meta: { name: 'PublishJob' } }
    /**
     * Find zero or one PublishJob that matches the filter.
     * @param {PublishJobFindUniqueArgs} args - Arguments to find a PublishJob
     * @example
     * // Get one PublishJob
     * const publishJob = await prisma.publishJob.findUnique({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findUnique<T extends PublishJobFindUniqueArgs>(args: SelectSubset<T, PublishJobFindUniqueArgs<ExtArgs>>): Prisma__PublishJobClient<$Result.GetResult<Prisma.$PublishJobPayload<ExtArgs>, T, "findUnique"> | null, null, ExtArgs>

    /**
     * Find one PublishJob that matches the filter or throw an error with `error.code='P2025'` 
     * if no matches were found.
     * @param {PublishJobFindUniqueOrThrowArgs} args - Arguments to find a PublishJob
     * @example
     * // Get one PublishJob
     * const publishJob = await prisma.publishJob.findUniqueOrThrow({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findUniqueOrThrow<T extends PublishJobFindUniqueOrThrowArgs>(args: SelectSubset<T, PublishJobFindUniqueOrThrowArgs<ExtArgs>>): Prisma__PublishJobClient<$Result.GetResult<Prisma.$PublishJobPayload<ExtArgs>, T, "findUniqueOrThrow">, never, ExtArgs>

    /**
     * Find the first PublishJob that matches the filter.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {PublishJobFindFirstArgs} args - Arguments to find a PublishJob
     * @example
     * // Get one PublishJob
     * const publishJob = await prisma.publishJob.findFirst({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findFirst<T extends PublishJobFindFirstArgs>(args?: SelectSubset<T, PublishJobFindFirstArgs<ExtArgs>>): Prisma__PublishJobClient<$Result.GetResult<Prisma.$PublishJobPayload<ExtArgs>, T, "findFirst"> | null, null, ExtArgs>

    /**
     * Find the first PublishJob that matches the filter or
     * throw `PrismaKnownClientError` with `P2025` code if no matches were found.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {PublishJobFindFirstOrThrowArgs} args - Arguments to find a PublishJob
     * @example
     * // Get one PublishJob
     * const publishJob = await prisma.publishJob.findFirstOrThrow({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findFirstOrThrow<T extends PublishJobFindFirstOrThrowArgs>(args?: SelectSubset<T, PublishJobFindFirstOrThrowArgs<ExtArgs>>): Prisma__PublishJobClient<$Result.GetResult<Prisma.$PublishJobPayload<ExtArgs>, T, "findFirstOrThrow">, never, ExtArgs>

    /**
     * Find zero or more PublishJobs that matches the filter.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {PublishJobFindManyArgs} args - Arguments to filter and select certain fields only.
     * @example
     * // Get all PublishJobs
     * const publishJobs = await prisma.publishJob.findMany()
     * 
     * // Get first 10 PublishJobs
     * const publishJobs = await prisma.publishJob.findMany({ take: 10 })
     * 
     * // Only select the `id`
     * const publishJobWithIdOnly = await prisma.publishJob.findMany({ select: { id: true } })
     * 
     */
    findMany<T extends PublishJobFindManyArgs>(args?: SelectSubset<T, PublishJobFindManyArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$PublishJobPayload<ExtArgs>, T, "findMany">>

    /**
     * Create a PublishJob.
     * @param {PublishJobCreateArgs} args - Arguments to create a PublishJob.
     * @example
     * // Create one PublishJob
     * const PublishJob = await prisma.publishJob.create({
     *   data: {
     *     // ... data to create a PublishJob
     *   }
     * })
     * 
     */
    create<T extends PublishJobCreateArgs>(args: SelectSubset<T, PublishJobCreateArgs<ExtArgs>>): Prisma__PublishJobClient<$Result.GetResult<Prisma.$PublishJobPayload<ExtArgs>, T, "create">, never, ExtArgs>

    /**
     * Create many PublishJobs.
     * @param {PublishJobCreateManyArgs} args - Arguments to create many PublishJobs.
     * @example
     * // Create many PublishJobs
     * const publishJob = await prisma.publishJob.createMany({
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     *     
     */
    createMany<T extends PublishJobCreateManyArgs>(args?: SelectSubset<T, PublishJobCreateManyArgs<ExtArgs>>): Prisma.PrismaPromise<BatchPayload>

    /**
     * Create many PublishJobs and returns the data saved in the database.
     * @param {PublishJobCreateManyAndReturnArgs} args - Arguments to create many PublishJobs.
     * @example
     * // Create many PublishJobs
     * const publishJob = await prisma.publishJob.createManyAndReturn({
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * 
     * // Create many PublishJobs and only return the `id`
     * const publishJobWithIdOnly = await prisma.publishJob.createManyAndReturn({ 
     *   select: { id: true },
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * 
     */
    createManyAndReturn<T extends PublishJobCreateManyAndReturnArgs>(args?: SelectSubset<T, PublishJobCreateManyAndReturnArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$PublishJobPayload<ExtArgs>, T, "createManyAndReturn">>

    /**
     * Delete a PublishJob.
     * @param {PublishJobDeleteArgs} args - Arguments to delete one PublishJob.
     * @example
     * // Delete one PublishJob
     * const PublishJob = await prisma.publishJob.delete({
     *   where: {
     *     // ... filter to delete one PublishJob
     *   }
     * })
     * 
     */
    delete<T extends PublishJobDeleteArgs>(args: SelectSubset<T, PublishJobDeleteArgs<ExtArgs>>): Prisma__PublishJobClient<$Result.GetResult<Prisma.$PublishJobPayload<ExtArgs>, T, "delete">, never, ExtArgs>

    /**
     * Update one PublishJob.
     * @param {PublishJobUpdateArgs} args - Arguments to update one PublishJob.
     * @example
     * // Update one PublishJob
     * const publishJob = await prisma.publishJob.update({
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: {
     *     // ... provide data here
     *   }
     * })
     * 
     */
    update<T extends PublishJobUpdateArgs>(args: SelectSubset<T, PublishJobUpdateArgs<ExtArgs>>): Prisma__PublishJobClient<$Result.GetResult<Prisma.$PublishJobPayload<ExtArgs>, T, "update">, never, ExtArgs>

    /**
     * Delete zero or more PublishJobs.
     * @param {PublishJobDeleteManyArgs} args - Arguments to filter PublishJobs to delete.
     * @example
     * // Delete a few PublishJobs
     * const { count } = await prisma.publishJob.deleteMany({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     * 
     */
    deleteMany<T extends PublishJobDeleteManyArgs>(args?: SelectSubset<T, PublishJobDeleteManyArgs<ExtArgs>>): Prisma.PrismaPromise<BatchPayload>

    /**
     * Update zero or more PublishJobs.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {PublishJobUpdateManyArgs} args - Arguments to update one or more rows.
     * @example
     * // Update many PublishJobs
     * const publishJob = await prisma.publishJob.updateMany({
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: {
     *     // ... provide data here
     *   }
     * })
     * 
     */
    updateMany<T extends PublishJobUpdateManyArgs>(args: SelectSubset<T, PublishJobUpdateManyArgs<ExtArgs>>): Prisma.PrismaPromise<BatchPayload>

    /**
     * Create or update one PublishJob.
     * @param {PublishJobUpsertArgs} args - Arguments to update or create a PublishJob.
     * @example
     * // Update or create a PublishJob
     * const publishJob = await prisma.publishJob.upsert({
     *   create: {
     *     // ... data to create a PublishJob
     *   },
     *   update: {
     *     // ... in case it already exists, update
     *   },
     *   where: {
     *     // ... the filter for the PublishJob we want to update
     *   }
     * })
     */
    upsert<T extends PublishJobUpsertArgs>(args: SelectSubset<T, PublishJobUpsertArgs<ExtArgs>>): Prisma__PublishJobClient<$Result.GetResult<Prisma.$PublishJobPayload<ExtArgs>, T, "upsert">, never, ExtArgs>


    /**
     * Count the number of PublishJobs.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {PublishJobCountArgs} args - Arguments to filter PublishJobs to count.
     * @example
     * // Count the number of PublishJobs
     * const count = await prisma.publishJob.count({
     *   where: {
     *     // ... the filter for the PublishJobs we want to count
     *   }
     * })
    **/
    count<T extends PublishJobCountArgs>(
      args?: Subset<T, PublishJobCountArgs>,
    ): Prisma.PrismaPromise<
      T extends $Utils.Record<'select', any>
        ? T['select'] extends true
          ? number
          : GetScalarType<T['select'], PublishJobCountAggregateOutputType>
        : number
    >

    /**
     * Allows you to perform aggregations operations on a PublishJob.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {PublishJobAggregateArgs} args - Select which aggregations you would like to apply and on what fields.
     * @example
     * // Ordered by age ascending
     * // Where email contains prisma.io
     * // Limited to the 10 users
     * const aggregations = await prisma.user.aggregate({
     *   _avg: {
     *     age: true,
     *   },
     *   where: {
     *     email: {
     *       contains: "prisma.io",
     *     },
     *   },
     *   orderBy: {
     *     age: "asc",
     *   },
     *   take: 10,
     * })
    **/
    aggregate<T extends PublishJobAggregateArgs>(args: Subset<T, PublishJobAggregateArgs>): Prisma.PrismaPromise<GetPublishJobAggregateType<T>>

    /**
     * Group by PublishJob.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {PublishJobGroupByArgs} args - Group by arguments.
     * @example
     * // Group by city, order by createdAt, get count
     * const result = await prisma.user.groupBy({
     *   by: ['city', 'createdAt'],
     *   orderBy: {
     *     createdAt: true
     *   },
     *   _count: {
     *     _all: true
     *   },
     * })
     * 
    **/
    groupBy<
      T extends PublishJobGroupByArgs,
      HasSelectOrTake extends Or<
        Extends<'skip', Keys<T>>,
        Extends<'take', Keys<T>>
      >,
      OrderByArg extends True extends HasSelectOrTake
        ? { orderBy: PublishJobGroupByArgs['orderBy'] }
        : { orderBy?: PublishJobGroupByArgs['orderBy'] },
      OrderFields extends ExcludeUnderscoreKeys<Keys<MaybeTupleToUnion<T['orderBy']>>>,
      ByFields extends MaybeTupleToUnion<T['by']>,
      ByValid extends Has<ByFields, OrderFields>,
      HavingFields extends GetHavingFields<T['having']>,
      HavingValid extends Has<ByFields, HavingFields>,
      ByEmpty extends T['by'] extends never[] ? True : False,
      InputErrors extends ByEmpty extends True
      ? `Error: "by" must not be empty.`
      : HavingValid extends False
      ? {
          [P in HavingFields]: P extends ByFields
            ? never
            : P extends string
            ? `Error: Field "${P}" used in "having" needs to be provided in "by".`
            : [
                Error,
                'Field ',
                P,
                ` in "having" needs to be provided in "by"`,
              ]
        }[HavingFields]
      : 'take' extends Keys<T>
      ? 'orderBy' extends Keys<T>
        ? ByValid extends True
          ? {}
          : {
              [P in OrderFields]: P extends ByFields
                ? never
                : `Error: Field "${P}" in "orderBy" needs to be provided in "by"`
            }[OrderFields]
        : 'Error: If you provide "take", you also need to provide "orderBy"'
      : 'skip' extends Keys<T>
      ? 'orderBy' extends Keys<T>
        ? ByValid extends True
          ? {}
          : {
              [P in OrderFields]: P extends ByFields
                ? never
                : `Error: Field "${P}" in "orderBy" needs to be provided in "by"`
            }[OrderFields]
        : 'Error: If you provide "skip", you also need to provide "orderBy"'
      : ByValid extends True
      ? {}
      : {
          [P in OrderFields]: P extends ByFields
            ? never
            : `Error: Field "${P}" in "orderBy" needs to be provided in "by"`
        }[OrderFields]
    >(args: SubsetIntersection<T, PublishJobGroupByArgs, OrderByArg> & InputErrors): {} extends InputErrors ? GetPublishJobGroupByPayload<T> : Prisma.PrismaPromise<InputErrors>
  /**
   * Fields of the PublishJob model
   */
  readonly fields: PublishJobFieldRefs;
  }

  /**
   * The delegate class that acts as a "Promise-like" for PublishJob.
   * Why is this prefixed with `Prisma__`?
   * Because we want to prevent naming conflicts as mentioned in
   * https://github.com/prisma/prisma-client-js/issues/707
   */
  export interface Prisma__PublishJobClient<T, Null = never, ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> extends Prisma.PrismaPromise<T> {
    readonly [Symbol.toStringTag]: "PrismaPromise"
    connection<T extends PlatformConnectionDefaultArgs<ExtArgs> = {}>(args?: Subset<T, PlatformConnectionDefaultArgs<ExtArgs>>): Prisma__PlatformConnectionClient<$Result.GetResult<Prisma.$PlatformConnectionPayload<ExtArgs>, T, "findUniqueOrThrow"> | Null, Null, ExtArgs>
    /**
     * Attaches callbacks for the resolution and/or rejection of the Promise.
     * @param onfulfilled The callback to execute when the Promise is resolved.
     * @param onrejected The callback to execute when the Promise is rejected.
     * @returns A Promise for the completion of which ever callback is executed.
     */
    then<TResult1 = T, TResult2 = never>(onfulfilled?: ((value: T) => TResult1 | PromiseLike<TResult1>) | undefined | null, onrejected?: ((reason: any) => TResult2 | PromiseLike<TResult2>) | undefined | null): $Utils.JsPromise<TResult1 | TResult2>
    /**
     * Attaches a callback for only the rejection of the Promise.
     * @param onrejected The callback to execute when the Promise is rejected.
     * @returns A Promise for the completion of the callback.
     */
    catch<TResult = never>(onrejected?: ((reason: any) => TResult | PromiseLike<TResult>) | undefined | null): $Utils.JsPromise<T | TResult>
    /**
     * Attaches a callback that is invoked when the Promise is settled (fulfilled or rejected). The
     * resolved value cannot be modified from the callback.
     * @param onfinally The callback to execute when the Promise is settled (fulfilled or rejected).
     * @returns A Promise for the completion of the callback.
     */
    finally(onfinally?: (() => void) | undefined | null): $Utils.JsPromise<T>
  }




  /**
   * Fields of the PublishJob model
   */ 
  interface PublishJobFieldRefs {
    readonly id: FieldRef<"PublishJob", 'String'>
    readonly clientId: FieldRef<"PublishJob", 'String'>
    readonly connectionId: FieldRef<"PublishJob", 'String'>
    readonly contentItemId: FieldRef<"PublishJob", 'String'>
    readonly platform: FieldRef<"PublishJob", 'String'>
    readonly status: FieldRef<"PublishJob", 'String'>
    readonly scheduledFor: FieldRef<"PublishJob", 'DateTime'>
    readonly publishedAt: FieldRef<"PublishJob", 'DateTime'>
    readonly platformPostId: FieldRef<"PublishJob", 'String'>
    readonly platformPostUrl: FieldRef<"PublishJob", 'String'>
    readonly error: FieldRef<"PublishJob", 'String'>
    readonly retryCount: FieldRef<"PublishJob", 'Int'>
    readonly createdAt: FieldRef<"PublishJob", 'DateTime'>
    readonly updatedAt: FieldRef<"PublishJob", 'DateTime'>
  }
    

  // Custom InputTypes
  /**
   * PublishJob findUnique
   */
  export type PublishJobFindUniqueArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the PublishJob
     */
    select?: PublishJobSelect<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: PublishJobInclude<ExtArgs> | null
    /**
     * Filter, which PublishJob to fetch.
     */
    where: PublishJobWhereUniqueInput
  }

  /**
   * PublishJob findUniqueOrThrow
   */
  export type PublishJobFindUniqueOrThrowArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the PublishJob
     */
    select?: PublishJobSelect<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: PublishJobInclude<ExtArgs> | null
    /**
     * Filter, which PublishJob to fetch.
     */
    where: PublishJobWhereUniqueInput
  }

  /**
   * PublishJob findFirst
   */
  export type PublishJobFindFirstArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the PublishJob
     */
    select?: PublishJobSelect<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: PublishJobInclude<ExtArgs> | null
    /**
     * Filter, which PublishJob to fetch.
     */
    where?: PublishJobWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of PublishJobs to fetch.
     */
    orderBy?: PublishJobOrderByWithRelationInput | PublishJobOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the position for searching for PublishJobs.
     */
    cursor?: PublishJobWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` PublishJobs from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` PublishJobs.
     */
    skip?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/distinct Distinct Docs}
     * 
     * Filter by unique combinations of PublishJobs.
     */
    distinct?: PublishJobScalarFieldEnum | PublishJobScalarFieldEnum[]
  }

  /**
   * PublishJob findFirstOrThrow
   */
  export type PublishJobFindFirstOrThrowArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the PublishJob
     */
    select?: PublishJobSelect<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: PublishJobInclude<ExtArgs> | null
    /**
     * Filter, which PublishJob to fetch.
     */
    where?: PublishJobWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of PublishJobs to fetch.
     */
    orderBy?: PublishJobOrderByWithRelationInput | PublishJobOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the position for searching for PublishJobs.
     */
    cursor?: PublishJobWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` PublishJobs from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` PublishJobs.
     */
    skip?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/distinct Distinct Docs}
     * 
     * Filter by unique combinations of PublishJobs.
     */
    distinct?: PublishJobScalarFieldEnum | PublishJobScalarFieldEnum[]
  }

  /**
   * PublishJob findMany
   */
  export type PublishJobFindManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the PublishJob
     */
    select?: PublishJobSelect<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: PublishJobInclude<ExtArgs> | null
    /**
     * Filter, which PublishJobs to fetch.
     */
    where?: PublishJobWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of PublishJobs to fetch.
     */
    orderBy?: PublishJobOrderByWithRelationInput | PublishJobOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the position for listing PublishJobs.
     */
    cursor?: PublishJobWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` PublishJobs from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` PublishJobs.
     */
    skip?: number
    distinct?: PublishJobScalarFieldEnum | PublishJobScalarFieldEnum[]
  }

  /**
   * PublishJob create
   */
  export type PublishJobCreateArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the PublishJob
     */
    select?: PublishJobSelect<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: PublishJobInclude<ExtArgs> | null
    /**
     * The data needed to create a PublishJob.
     */
    data: XOR<PublishJobCreateInput, PublishJobUncheckedCreateInput>
  }

  /**
   * PublishJob createMany
   */
  export type PublishJobCreateManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * The data used to create many PublishJobs.
     */
    data: PublishJobCreateManyInput | PublishJobCreateManyInput[]
    skipDuplicates?: boolean
  }

  /**
   * PublishJob createManyAndReturn
   */
  export type PublishJobCreateManyAndReturnArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the PublishJob
     */
    select?: PublishJobSelectCreateManyAndReturn<ExtArgs> | null
    /**
     * The data used to create many PublishJobs.
     */
    data: PublishJobCreateManyInput | PublishJobCreateManyInput[]
    skipDuplicates?: boolean
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: PublishJobIncludeCreateManyAndReturn<ExtArgs> | null
  }

  /**
   * PublishJob update
   */
  export type PublishJobUpdateArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the PublishJob
     */
    select?: PublishJobSelect<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: PublishJobInclude<ExtArgs> | null
    /**
     * The data needed to update a PublishJob.
     */
    data: XOR<PublishJobUpdateInput, PublishJobUncheckedUpdateInput>
    /**
     * Choose, which PublishJob to update.
     */
    where: PublishJobWhereUniqueInput
  }

  /**
   * PublishJob updateMany
   */
  export type PublishJobUpdateManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * The data used to update PublishJobs.
     */
    data: XOR<PublishJobUpdateManyMutationInput, PublishJobUncheckedUpdateManyInput>
    /**
     * Filter which PublishJobs to update
     */
    where?: PublishJobWhereInput
  }

  /**
   * PublishJob upsert
   */
  export type PublishJobUpsertArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the PublishJob
     */
    select?: PublishJobSelect<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: PublishJobInclude<ExtArgs> | null
    /**
     * The filter to search for the PublishJob to update in case it exists.
     */
    where: PublishJobWhereUniqueInput
    /**
     * In case the PublishJob found by the `where` argument doesn't exist, create a new PublishJob with this data.
     */
    create: XOR<PublishJobCreateInput, PublishJobUncheckedCreateInput>
    /**
     * In case the PublishJob was found with the provided `where` argument, update it with this data.
     */
    update: XOR<PublishJobUpdateInput, PublishJobUncheckedUpdateInput>
  }

  /**
   * PublishJob delete
   */
  export type PublishJobDeleteArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the PublishJob
     */
    select?: PublishJobSelect<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: PublishJobInclude<ExtArgs> | null
    /**
     * Filter which PublishJob to delete.
     */
    where: PublishJobWhereUniqueInput
  }

  /**
   * PublishJob deleteMany
   */
  export type PublishJobDeleteManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Filter which PublishJobs to delete
     */
    where?: PublishJobWhereInput
  }

  /**
   * PublishJob without action
   */
  export type PublishJobDefaultArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the PublishJob
     */
    select?: PublishJobSelect<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: PublishJobInclude<ExtArgs> | null
  }


  /**
   * Model TrendReport
   */

  export type AggregateTrendReport = {
    _count: TrendReportCountAggregateOutputType | null
    _min: TrendReportMinAggregateOutputType | null
    _max: TrendReportMaxAggregateOutputType | null
  }

  export type TrendReportMinAggregateOutputType = {
    id: string | null
    clientId: string | null
    agencyId: string | null
    platform: string | null
    industry: string | null
    reportType: string | null
    aiAnalysis: string | null
    fetchedAt: Date | null
    expiresAt: Date | null
  }

  export type TrendReportMaxAggregateOutputType = {
    id: string | null
    clientId: string | null
    agencyId: string | null
    platform: string | null
    industry: string | null
    reportType: string | null
    aiAnalysis: string | null
    fetchedAt: Date | null
    expiresAt: Date | null
  }

  export type TrendReportCountAggregateOutputType = {
    id: number
    clientId: number
    agencyId: number
    platform: number
    industry: number
    reportType: number
    data: number
    aiAnalysis: number
    fetchedAt: number
    expiresAt: number
    _all: number
  }


  export type TrendReportMinAggregateInputType = {
    id?: true
    clientId?: true
    agencyId?: true
    platform?: true
    industry?: true
    reportType?: true
    aiAnalysis?: true
    fetchedAt?: true
    expiresAt?: true
  }

  export type TrendReportMaxAggregateInputType = {
    id?: true
    clientId?: true
    agencyId?: true
    platform?: true
    industry?: true
    reportType?: true
    aiAnalysis?: true
    fetchedAt?: true
    expiresAt?: true
  }

  export type TrendReportCountAggregateInputType = {
    id?: true
    clientId?: true
    agencyId?: true
    platform?: true
    industry?: true
    reportType?: true
    data?: true
    aiAnalysis?: true
    fetchedAt?: true
    expiresAt?: true
    _all?: true
  }

  export type TrendReportAggregateArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Filter which TrendReport to aggregate.
     */
    where?: TrendReportWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of TrendReports to fetch.
     */
    orderBy?: TrendReportOrderByWithRelationInput | TrendReportOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the start position
     */
    cursor?: TrendReportWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` TrendReports from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` TrendReports.
     */
    skip?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Count returned TrendReports
    **/
    _count?: true | TrendReportCountAggregateInputType
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Select which fields to find the minimum value
    **/
    _min?: TrendReportMinAggregateInputType
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Select which fields to find the maximum value
    **/
    _max?: TrendReportMaxAggregateInputType
  }

  export type GetTrendReportAggregateType<T extends TrendReportAggregateArgs> = {
        [P in keyof T & keyof AggregateTrendReport]: P extends '_count' | 'count'
      ? T[P] extends true
        ? number
        : GetScalarType<T[P], AggregateTrendReport[P]>
      : GetScalarType<T[P], AggregateTrendReport[P]>
  }




  export type TrendReportGroupByArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    where?: TrendReportWhereInput
    orderBy?: TrendReportOrderByWithAggregationInput | TrendReportOrderByWithAggregationInput[]
    by: TrendReportScalarFieldEnum[] | TrendReportScalarFieldEnum
    having?: TrendReportScalarWhereWithAggregatesInput
    take?: number
    skip?: number
    _count?: TrendReportCountAggregateInputType | true
    _min?: TrendReportMinAggregateInputType
    _max?: TrendReportMaxAggregateInputType
  }

  export type TrendReportGroupByOutputType = {
    id: string
    clientId: string | null
    agencyId: string
    platform: string
    industry: string | null
    reportType: string
    data: JsonValue
    aiAnalysis: string | null
    fetchedAt: Date
    expiresAt: Date
    _count: TrendReportCountAggregateOutputType | null
    _min: TrendReportMinAggregateOutputType | null
    _max: TrendReportMaxAggregateOutputType | null
  }

  type GetTrendReportGroupByPayload<T extends TrendReportGroupByArgs> = Prisma.PrismaPromise<
    Array<
      PickEnumerable<TrendReportGroupByOutputType, T['by']> &
        {
          [P in ((keyof T) & (keyof TrendReportGroupByOutputType))]: P extends '_count'
            ? T[P] extends boolean
              ? number
              : GetScalarType<T[P], TrendReportGroupByOutputType[P]>
            : GetScalarType<T[P], TrendReportGroupByOutputType[P]>
        }
      >
    >


  export type TrendReportSelect<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetSelect<{
    id?: boolean
    clientId?: boolean
    agencyId?: boolean
    platform?: boolean
    industry?: boolean
    reportType?: boolean
    data?: boolean
    aiAnalysis?: boolean
    fetchedAt?: boolean
    expiresAt?: boolean
  }, ExtArgs["result"]["trendReport"]>

  export type TrendReportSelectCreateManyAndReturn<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetSelect<{
    id?: boolean
    clientId?: boolean
    agencyId?: boolean
    platform?: boolean
    industry?: boolean
    reportType?: boolean
    data?: boolean
    aiAnalysis?: boolean
    fetchedAt?: boolean
    expiresAt?: boolean
  }, ExtArgs["result"]["trendReport"]>

  export type TrendReportSelectScalar = {
    id?: boolean
    clientId?: boolean
    agencyId?: boolean
    platform?: boolean
    industry?: boolean
    reportType?: boolean
    data?: boolean
    aiAnalysis?: boolean
    fetchedAt?: boolean
    expiresAt?: boolean
  }


  export type $TrendReportPayload<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    name: "TrendReport"
    objects: {}
    scalars: $Extensions.GetPayloadResult<{
      id: string
      clientId: string | null
      agencyId: string
      platform: string
      industry: string | null
      reportType: string
      data: Prisma.JsonValue
      aiAnalysis: string | null
      fetchedAt: Date
      expiresAt: Date
    }, ExtArgs["result"]["trendReport"]>
    composites: {}
  }

  type TrendReportGetPayload<S extends boolean | null | undefined | TrendReportDefaultArgs> = $Result.GetResult<Prisma.$TrendReportPayload, S>

  type TrendReportCountArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = 
    Omit<TrendReportFindManyArgs, 'select' | 'include' | 'distinct'> & {
      select?: TrendReportCountAggregateInputType | true
    }

  export interface TrendReportDelegate<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> {
    [K: symbol]: { types: Prisma.TypeMap<ExtArgs>['model']['TrendReport'], meta: { name: 'TrendReport' } }
    /**
     * Find zero or one TrendReport that matches the filter.
     * @param {TrendReportFindUniqueArgs} args - Arguments to find a TrendReport
     * @example
     * // Get one TrendReport
     * const trendReport = await prisma.trendReport.findUnique({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findUnique<T extends TrendReportFindUniqueArgs>(args: SelectSubset<T, TrendReportFindUniqueArgs<ExtArgs>>): Prisma__TrendReportClient<$Result.GetResult<Prisma.$TrendReportPayload<ExtArgs>, T, "findUnique"> | null, null, ExtArgs>

    /**
     * Find one TrendReport that matches the filter or throw an error with `error.code='P2025'` 
     * if no matches were found.
     * @param {TrendReportFindUniqueOrThrowArgs} args - Arguments to find a TrendReport
     * @example
     * // Get one TrendReport
     * const trendReport = await prisma.trendReport.findUniqueOrThrow({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findUniqueOrThrow<T extends TrendReportFindUniqueOrThrowArgs>(args: SelectSubset<T, TrendReportFindUniqueOrThrowArgs<ExtArgs>>): Prisma__TrendReportClient<$Result.GetResult<Prisma.$TrendReportPayload<ExtArgs>, T, "findUniqueOrThrow">, never, ExtArgs>

    /**
     * Find the first TrendReport that matches the filter.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {TrendReportFindFirstArgs} args - Arguments to find a TrendReport
     * @example
     * // Get one TrendReport
     * const trendReport = await prisma.trendReport.findFirst({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findFirst<T extends TrendReportFindFirstArgs>(args?: SelectSubset<T, TrendReportFindFirstArgs<ExtArgs>>): Prisma__TrendReportClient<$Result.GetResult<Prisma.$TrendReportPayload<ExtArgs>, T, "findFirst"> | null, null, ExtArgs>

    /**
     * Find the first TrendReport that matches the filter or
     * throw `PrismaKnownClientError` with `P2025` code if no matches were found.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {TrendReportFindFirstOrThrowArgs} args - Arguments to find a TrendReport
     * @example
     * // Get one TrendReport
     * const trendReport = await prisma.trendReport.findFirstOrThrow({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findFirstOrThrow<T extends TrendReportFindFirstOrThrowArgs>(args?: SelectSubset<T, TrendReportFindFirstOrThrowArgs<ExtArgs>>): Prisma__TrendReportClient<$Result.GetResult<Prisma.$TrendReportPayload<ExtArgs>, T, "findFirstOrThrow">, never, ExtArgs>

    /**
     * Find zero or more TrendReports that matches the filter.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {TrendReportFindManyArgs} args - Arguments to filter and select certain fields only.
     * @example
     * // Get all TrendReports
     * const trendReports = await prisma.trendReport.findMany()
     * 
     * // Get first 10 TrendReports
     * const trendReports = await prisma.trendReport.findMany({ take: 10 })
     * 
     * // Only select the `id`
     * const trendReportWithIdOnly = await prisma.trendReport.findMany({ select: { id: true } })
     * 
     */
    findMany<T extends TrendReportFindManyArgs>(args?: SelectSubset<T, TrendReportFindManyArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$TrendReportPayload<ExtArgs>, T, "findMany">>

    /**
     * Create a TrendReport.
     * @param {TrendReportCreateArgs} args - Arguments to create a TrendReport.
     * @example
     * // Create one TrendReport
     * const TrendReport = await prisma.trendReport.create({
     *   data: {
     *     // ... data to create a TrendReport
     *   }
     * })
     * 
     */
    create<T extends TrendReportCreateArgs>(args: SelectSubset<T, TrendReportCreateArgs<ExtArgs>>): Prisma__TrendReportClient<$Result.GetResult<Prisma.$TrendReportPayload<ExtArgs>, T, "create">, never, ExtArgs>

    /**
     * Create many TrendReports.
     * @param {TrendReportCreateManyArgs} args - Arguments to create many TrendReports.
     * @example
     * // Create many TrendReports
     * const trendReport = await prisma.trendReport.createMany({
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     *     
     */
    createMany<T extends TrendReportCreateManyArgs>(args?: SelectSubset<T, TrendReportCreateManyArgs<ExtArgs>>): Prisma.PrismaPromise<BatchPayload>

    /**
     * Create many TrendReports and returns the data saved in the database.
     * @param {TrendReportCreateManyAndReturnArgs} args - Arguments to create many TrendReports.
     * @example
     * // Create many TrendReports
     * const trendReport = await prisma.trendReport.createManyAndReturn({
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * 
     * // Create many TrendReports and only return the `id`
     * const trendReportWithIdOnly = await prisma.trendReport.createManyAndReturn({ 
     *   select: { id: true },
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * 
     */
    createManyAndReturn<T extends TrendReportCreateManyAndReturnArgs>(args?: SelectSubset<T, TrendReportCreateManyAndReturnArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$TrendReportPayload<ExtArgs>, T, "createManyAndReturn">>

    /**
     * Delete a TrendReport.
     * @param {TrendReportDeleteArgs} args - Arguments to delete one TrendReport.
     * @example
     * // Delete one TrendReport
     * const TrendReport = await prisma.trendReport.delete({
     *   where: {
     *     // ... filter to delete one TrendReport
     *   }
     * })
     * 
     */
    delete<T extends TrendReportDeleteArgs>(args: SelectSubset<T, TrendReportDeleteArgs<ExtArgs>>): Prisma__TrendReportClient<$Result.GetResult<Prisma.$TrendReportPayload<ExtArgs>, T, "delete">, never, ExtArgs>

    /**
     * Update one TrendReport.
     * @param {TrendReportUpdateArgs} args - Arguments to update one TrendReport.
     * @example
     * // Update one TrendReport
     * const trendReport = await prisma.trendReport.update({
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: {
     *     // ... provide data here
     *   }
     * })
     * 
     */
    update<T extends TrendReportUpdateArgs>(args: SelectSubset<T, TrendReportUpdateArgs<ExtArgs>>): Prisma__TrendReportClient<$Result.GetResult<Prisma.$TrendReportPayload<ExtArgs>, T, "update">, never, ExtArgs>

    /**
     * Delete zero or more TrendReports.
     * @param {TrendReportDeleteManyArgs} args - Arguments to filter TrendReports to delete.
     * @example
     * // Delete a few TrendReports
     * const { count } = await prisma.trendReport.deleteMany({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     * 
     */
    deleteMany<T extends TrendReportDeleteManyArgs>(args?: SelectSubset<T, TrendReportDeleteManyArgs<ExtArgs>>): Prisma.PrismaPromise<BatchPayload>

    /**
     * Update zero or more TrendReports.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {TrendReportUpdateManyArgs} args - Arguments to update one or more rows.
     * @example
     * // Update many TrendReports
     * const trendReport = await prisma.trendReport.updateMany({
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: {
     *     // ... provide data here
     *   }
     * })
     * 
     */
    updateMany<T extends TrendReportUpdateManyArgs>(args: SelectSubset<T, TrendReportUpdateManyArgs<ExtArgs>>): Prisma.PrismaPromise<BatchPayload>

    /**
     * Create or update one TrendReport.
     * @param {TrendReportUpsertArgs} args - Arguments to update or create a TrendReport.
     * @example
     * // Update or create a TrendReport
     * const trendReport = await prisma.trendReport.upsert({
     *   create: {
     *     // ... data to create a TrendReport
     *   },
     *   update: {
     *     // ... in case it already exists, update
     *   },
     *   where: {
     *     // ... the filter for the TrendReport we want to update
     *   }
     * })
     */
    upsert<T extends TrendReportUpsertArgs>(args: SelectSubset<T, TrendReportUpsertArgs<ExtArgs>>): Prisma__TrendReportClient<$Result.GetResult<Prisma.$TrendReportPayload<ExtArgs>, T, "upsert">, never, ExtArgs>


    /**
     * Count the number of TrendReports.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {TrendReportCountArgs} args - Arguments to filter TrendReports to count.
     * @example
     * // Count the number of TrendReports
     * const count = await prisma.trendReport.count({
     *   where: {
     *     // ... the filter for the TrendReports we want to count
     *   }
     * })
    **/
    count<T extends TrendReportCountArgs>(
      args?: Subset<T, TrendReportCountArgs>,
    ): Prisma.PrismaPromise<
      T extends $Utils.Record<'select', any>
        ? T['select'] extends true
          ? number
          : GetScalarType<T['select'], TrendReportCountAggregateOutputType>
        : number
    >

    /**
     * Allows you to perform aggregations operations on a TrendReport.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {TrendReportAggregateArgs} args - Select which aggregations you would like to apply and on what fields.
     * @example
     * // Ordered by age ascending
     * // Where email contains prisma.io
     * // Limited to the 10 users
     * const aggregations = await prisma.user.aggregate({
     *   _avg: {
     *     age: true,
     *   },
     *   where: {
     *     email: {
     *       contains: "prisma.io",
     *     },
     *   },
     *   orderBy: {
     *     age: "asc",
     *   },
     *   take: 10,
     * })
    **/
    aggregate<T extends TrendReportAggregateArgs>(args: Subset<T, TrendReportAggregateArgs>): Prisma.PrismaPromise<GetTrendReportAggregateType<T>>

    /**
     * Group by TrendReport.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {TrendReportGroupByArgs} args - Group by arguments.
     * @example
     * // Group by city, order by createdAt, get count
     * const result = await prisma.user.groupBy({
     *   by: ['city', 'createdAt'],
     *   orderBy: {
     *     createdAt: true
     *   },
     *   _count: {
     *     _all: true
     *   },
     * })
     * 
    **/
    groupBy<
      T extends TrendReportGroupByArgs,
      HasSelectOrTake extends Or<
        Extends<'skip', Keys<T>>,
        Extends<'take', Keys<T>>
      >,
      OrderByArg extends True extends HasSelectOrTake
        ? { orderBy: TrendReportGroupByArgs['orderBy'] }
        : { orderBy?: TrendReportGroupByArgs['orderBy'] },
      OrderFields extends ExcludeUnderscoreKeys<Keys<MaybeTupleToUnion<T['orderBy']>>>,
      ByFields extends MaybeTupleToUnion<T['by']>,
      ByValid extends Has<ByFields, OrderFields>,
      HavingFields extends GetHavingFields<T['having']>,
      HavingValid extends Has<ByFields, HavingFields>,
      ByEmpty extends T['by'] extends never[] ? True : False,
      InputErrors extends ByEmpty extends True
      ? `Error: "by" must not be empty.`
      : HavingValid extends False
      ? {
          [P in HavingFields]: P extends ByFields
            ? never
            : P extends string
            ? `Error: Field "${P}" used in "having" needs to be provided in "by".`
            : [
                Error,
                'Field ',
                P,
                ` in "having" needs to be provided in "by"`,
              ]
        }[HavingFields]
      : 'take' extends Keys<T>
      ? 'orderBy' extends Keys<T>
        ? ByValid extends True
          ? {}
          : {
              [P in OrderFields]: P extends ByFields
                ? never
                : `Error: Field "${P}" in "orderBy" needs to be provided in "by"`
            }[OrderFields]
        : 'Error: If you provide "take", you also need to provide "orderBy"'
      : 'skip' extends Keys<T>
      ? 'orderBy' extends Keys<T>
        ? ByValid extends True
          ? {}
          : {
              [P in OrderFields]: P extends ByFields
                ? never
                : `Error: Field "${P}" in "orderBy" needs to be provided in "by"`
            }[OrderFields]
        : 'Error: If you provide "skip", you also need to provide "orderBy"'
      : ByValid extends True
      ? {}
      : {
          [P in OrderFields]: P extends ByFields
            ? never
            : `Error: Field "${P}" in "orderBy" needs to be provided in "by"`
        }[OrderFields]
    >(args: SubsetIntersection<T, TrendReportGroupByArgs, OrderByArg> & InputErrors): {} extends InputErrors ? GetTrendReportGroupByPayload<T> : Prisma.PrismaPromise<InputErrors>
  /**
   * Fields of the TrendReport model
   */
  readonly fields: TrendReportFieldRefs;
  }

  /**
   * The delegate class that acts as a "Promise-like" for TrendReport.
   * Why is this prefixed with `Prisma__`?
   * Because we want to prevent naming conflicts as mentioned in
   * https://github.com/prisma/prisma-client-js/issues/707
   */
  export interface Prisma__TrendReportClient<T, Null = never, ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> extends Prisma.PrismaPromise<T> {
    readonly [Symbol.toStringTag]: "PrismaPromise"
    /**
     * Attaches callbacks for the resolution and/or rejection of the Promise.
     * @param onfulfilled The callback to execute when the Promise is resolved.
     * @param onrejected The callback to execute when the Promise is rejected.
     * @returns A Promise for the completion of which ever callback is executed.
     */
    then<TResult1 = T, TResult2 = never>(onfulfilled?: ((value: T) => TResult1 | PromiseLike<TResult1>) | undefined | null, onrejected?: ((reason: any) => TResult2 | PromiseLike<TResult2>) | undefined | null): $Utils.JsPromise<TResult1 | TResult2>
    /**
     * Attaches a callback for only the rejection of the Promise.
     * @param onrejected The callback to execute when the Promise is rejected.
     * @returns A Promise for the completion of the callback.
     */
    catch<TResult = never>(onrejected?: ((reason: any) => TResult | PromiseLike<TResult>) | undefined | null): $Utils.JsPromise<T | TResult>
    /**
     * Attaches a callback that is invoked when the Promise is settled (fulfilled or rejected). The
     * resolved value cannot be modified from the callback.
     * @param onfinally The callback to execute when the Promise is settled (fulfilled or rejected).
     * @returns A Promise for the completion of the callback.
     */
    finally(onfinally?: (() => void) | undefined | null): $Utils.JsPromise<T>
  }




  /**
   * Fields of the TrendReport model
   */ 
  interface TrendReportFieldRefs {
    readonly id: FieldRef<"TrendReport", 'String'>
    readonly clientId: FieldRef<"TrendReport", 'String'>
    readonly agencyId: FieldRef<"TrendReport", 'String'>
    readonly platform: FieldRef<"TrendReport", 'String'>
    readonly industry: FieldRef<"TrendReport", 'String'>
    readonly reportType: FieldRef<"TrendReport", 'String'>
    readonly data: FieldRef<"TrendReport", 'Json'>
    readonly aiAnalysis: FieldRef<"TrendReport", 'String'>
    readonly fetchedAt: FieldRef<"TrendReport", 'DateTime'>
    readonly expiresAt: FieldRef<"TrendReport", 'DateTime'>
  }
    

  // Custom InputTypes
  /**
   * TrendReport findUnique
   */
  export type TrendReportFindUniqueArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the TrendReport
     */
    select?: TrendReportSelect<ExtArgs> | null
    /**
     * Filter, which TrendReport to fetch.
     */
    where: TrendReportWhereUniqueInput
  }

  /**
   * TrendReport findUniqueOrThrow
   */
  export type TrendReportFindUniqueOrThrowArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the TrendReport
     */
    select?: TrendReportSelect<ExtArgs> | null
    /**
     * Filter, which TrendReport to fetch.
     */
    where: TrendReportWhereUniqueInput
  }

  /**
   * TrendReport findFirst
   */
  export type TrendReportFindFirstArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the TrendReport
     */
    select?: TrendReportSelect<ExtArgs> | null
    /**
     * Filter, which TrendReport to fetch.
     */
    where?: TrendReportWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of TrendReports to fetch.
     */
    orderBy?: TrendReportOrderByWithRelationInput | TrendReportOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the position for searching for TrendReports.
     */
    cursor?: TrendReportWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` TrendReports from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` TrendReports.
     */
    skip?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/distinct Distinct Docs}
     * 
     * Filter by unique combinations of TrendReports.
     */
    distinct?: TrendReportScalarFieldEnum | TrendReportScalarFieldEnum[]
  }

  /**
   * TrendReport findFirstOrThrow
   */
  export type TrendReportFindFirstOrThrowArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the TrendReport
     */
    select?: TrendReportSelect<ExtArgs> | null
    /**
     * Filter, which TrendReport to fetch.
     */
    where?: TrendReportWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of TrendReports to fetch.
     */
    orderBy?: TrendReportOrderByWithRelationInput | TrendReportOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the position for searching for TrendReports.
     */
    cursor?: TrendReportWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` TrendReports from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` TrendReports.
     */
    skip?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/distinct Distinct Docs}
     * 
     * Filter by unique combinations of TrendReports.
     */
    distinct?: TrendReportScalarFieldEnum | TrendReportScalarFieldEnum[]
  }

  /**
   * TrendReport findMany
   */
  export type TrendReportFindManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the TrendReport
     */
    select?: TrendReportSelect<ExtArgs> | null
    /**
     * Filter, which TrendReports to fetch.
     */
    where?: TrendReportWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of TrendReports to fetch.
     */
    orderBy?: TrendReportOrderByWithRelationInput | TrendReportOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the position for listing TrendReports.
     */
    cursor?: TrendReportWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` TrendReports from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` TrendReports.
     */
    skip?: number
    distinct?: TrendReportScalarFieldEnum | TrendReportScalarFieldEnum[]
  }

  /**
   * TrendReport create
   */
  export type TrendReportCreateArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the TrendReport
     */
    select?: TrendReportSelect<ExtArgs> | null
    /**
     * The data needed to create a TrendReport.
     */
    data: XOR<TrendReportCreateInput, TrendReportUncheckedCreateInput>
  }

  /**
   * TrendReport createMany
   */
  export type TrendReportCreateManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * The data used to create many TrendReports.
     */
    data: TrendReportCreateManyInput | TrendReportCreateManyInput[]
    skipDuplicates?: boolean
  }

  /**
   * TrendReport createManyAndReturn
   */
  export type TrendReportCreateManyAndReturnArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the TrendReport
     */
    select?: TrendReportSelectCreateManyAndReturn<ExtArgs> | null
    /**
     * The data used to create many TrendReports.
     */
    data: TrendReportCreateManyInput | TrendReportCreateManyInput[]
    skipDuplicates?: boolean
  }

  /**
   * TrendReport update
   */
  export type TrendReportUpdateArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the TrendReport
     */
    select?: TrendReportSelect<ExtArgs> | null
    /**
     * The data needed to update a TrendReport.
     */
    data: XOR<TrendReportUpdateInput, TrendReportUncheckedUpdateInput>
    /**
     * Choose, which TrendReport to update.
     */
    where: TrendReportWhereUniqueInput
  }

  /**
   * TrendReport updateMany
   */
  export type TrendReportUpdateManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * The data used to update TrendReports.
     */
    data: XOR<TrendReportUpdateManyMutationInput, TrendReportUncheckedUpdateManyInput>
    /**
     * Filter which TrendReports to update
     */
    where?: TrendReportWhereInput
  }

  /**
   * TrendReport upsert
   */
  export type TrendReportUpsertArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the TrendReport
     */
    select?: TrendReportSelect<ExtArgs> | null
    /**
     * The filter to search for the TrendReport to update in case it exists.
     */
    where: TrendReportWhereUniqueInput
    /**
     * In case the TrendReport found by the `where` argument doesn't exist, create a new TrendReport with this data.
     */
    create: XOR<TrendReportCreateInput, TrendReportUncheckedCreateInput>
    /**
     * In case the TrendReport was found with the provided `where` argument, update it with this data.
     */
    update: XOR<TrendReportUpdateInput, TrendReportUncheckedUpdateInput>
  }

  /**
   * TrendReport delete
   */
  export type TrendReportDeleteArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the TrendReport
     */
    select?: TrendReportSelect<ExtArgs> | null
    /**
     * Filter which TrendReport to delete.
     */
    where: TrendReportWhereUniqueInput
  }

  /**
   * TrendReport deleteMany
   */
  export type TrendReportDeleteManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Filter which TrendReports to delete
     */
    where?: TrendReportWhereInput
  }

  /**
   * TrendReport without action
   */
  export type TrendReportDefaultArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the TrendReport
     */
    select?: TrendReportSelect<ExtArgs> | null
  }


  /**
   * Model AdCampaign
   */

  export type AggregateAdCampaign = {
    _count: AdCampaignCountAggregateOutputType | null
    _min: AdCampaignMinAggregateOutputType | null
    _max: AdCampaignMaxAggregateOutputType | null
  }

  export type AdCampaignMinAggregateOutputType = {
    id: string | null
    clientId: string | null
    connectionId: string | null
    platform: string | null
    platformCampaignId: string | null
    name: string | null
    objective: string | null
    status: string | null
    createdAt: Date | null
    updatedAt: Date | null
  }

  export type AdCampaignMaxAggregateOutputType = {
    id: string | null
    clientId: string | null
    connectionId: string | null
    platform: string | null
    platformCampaignId: string | null
    name: string | null
    objective: string | null
    status: string | null
    createdAt: Date | null
    updatedAt: Date | null
  }

  export type AdCampaignCountAggregateOutputType = {
    id: number
    clientId: number
    connectionId: number
    platform: number
    platformCampaignId: number
    name: number
    objective: number
    status: number
    budget: number
    targeting: number
    schedule: number
    platformData: number
    createdAt: number
    updatedAt: number
    _all: number
  }


  export type AdCampaignMinAggregateInputType = {
    id?: true
    clientId?: true
    connectionId?: true
    platform?: true
    platformCampaignId?: true
    name?: true
    objective?: true
    status?: true
    createdAt?: true
    updatedAt?: true
  }

  export type AdCampaignMaxAggregateInputType = {
    id?: true
    clientId?: true
    connectionId?: true
    platform?: true
    platformCampaignId?: true
    name?: true
    objective?: true
    status?: true
    createdAt?: true
    updatedAt?: true
  }

  export type AdCampaignCountAggregateInputType = {
    id?: true
    clientId?: true
    connectionId?: true
    platform?: true
    platformCampaignId?: true
    name?: true
    objective?: true
    status?: true
    budget?: true
    targeting?: true
    schedule?: true
    platformData?: true
    createdAt?: true
    updatedAt?: true
    _all?: true
  }

  export type AdCampaignAggregateArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Filter which AdCampaign to aggregate.
     */
    where?: AdCampaignWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of AdCampaigns to fetch.
     */
    orderBy?: AdCampaignOrderByWithRelationInput | AdCampaignOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the start position
     */
    cursor?: AdCampaignWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` AdCampaigns from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` AdCampaigns.
     */
    skip?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Count returned AdCampaigns
    **/
    _count?: true | AdCampaignCountAggregateInputType
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Select which fields to find the minimum value
    **/
    _min?: AdCampaignMinAggregateInputType
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Select which fields to find the maximum value
    **/
    _max?: AdCampaignMaxAggregateInputType
  }

  export type GetAdCampaignAggregateType<T extends AdCampaignAggregateArgs> = {
        [P in keyof T & keyof AggregateAdCampaign]: P extends '_count' | 'count'
      ? T[P] extends true
        ? number
        : GetScalarType<T[P], AggregateAdCampaign[P]>
      : GetScalarType<T[P], AggregateAdCampaign[P]>
  }




  export type AdCampaignGroupByArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    where?: AdCampaignWhereInput
    orderBy?: AdCampaignOrderByWithAggregationInput | AdCampaignOrderByWithAggregationInput[]
    by: AdCampaignScalarFieldEnum[] | AdCampaignScalarFieldEnum
    having?: AdCampaignScalarWhereWithAggregatesInput
    take?: number
    skip?: number
    _count?: AdCampaignCountAggregateInputType | true
    _min?: AdCampaignMinAggregateInputType
    _max?: AdCampaignMaxAggregateInputType
  }

  export type AdCampaignGroupByOutputType = {
    id: string
    clientId: string
    connectionId: string
    platform: string
    platformCampaignId: string | null
    name: string
    objective: string
    status: string
    budget: JsonValue
    targeting: JsonValue
    schedule: JsonValue | null
    platformData: JsonValue | null
    createdAt: Date
    updatedAt: Date
    _count: AdCampaignCountAggregateOutputType | null
    _min: AdCampaignMinAggregateOutputType | null
    _max: AdCampaignMaxAggregateOutputType | null
  }

  type GetAdCampaignGroupByPayload<T extends AdCampaignGroupByArgs> = Prisma.PrismaPromise<
    Array<
      PickEnumerable<AdCampaignGroupByOutputType, T['by']> &
        {
          [P in ((keyof T) & (keyof AdCampaignGroupByOutputType))]: P extends '_count'
            ? T[P] extends boolean
              ? number
              : GetScalarType<T[P], AdCampaignGroupByOutputType[P]>
            : GetScalarType<T[P], AdCampaignGroupByOutputType[P]>
        }
      >
    >


  export type AdCampaignSelect<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetSelect<{
    id?: boolean
    clientId?: boolean
    connectionId?: boolean
    platform?: boolean
    platformCampaignId?: boolean
    name?: boolean
    objective?: boolean
    status?: boolean
    budget?: boolean
    targeting?: boolean
    schedule?: boolean
    platformData?: boolean
    createdAt?: boolean
    updatedAt?: boolean
    connection?: boolean | PlatformConnectionDefaultArgs<ExtArgs>
    adSets?: boolean | AdCampaign$adSetsArgs<ExtArgs>
    _count?: boolean | AdCampaignCountOutputTypeDefaultArgs<ExtArgs>
  }, ExtArgs["result"]["adCampaign"]>

  export type AdCampaignSelectCreateManyAndReturn<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetSelect<{
    id?: boolean
    clientId?: boolean
    connectionId?: boolean
    platform?: boolean
    platformCampaignId?: boolean
    name?: boolean
    objective?: boolean
    status?: boolean
    budget?: boolean
    targeting?: boolean
    schedule?: boolean
    platformData?: boolean
    createdAt?: boolean
    updatedAt?: boolean
    connection?: boolean | PlatformConnectionDefaultArgs<ExtArgs>
  }, ExtArgs["result"]["adCampaign"]>

  export type AdCampaignSelectScalar = {
    id?: boolean
    clientId?: boolean
    connectionId?: boolean
    platform?: boolean
    platformCampaignId?: boolean
    name?: boolean
    objective?: boolean
    status?: boolean
    budget?: boolean
    targeting?: boolean
    schedule?: boolean
    platformData?: boolean
    createdAt?: boolean
    updatedAt?: boolean
  }

  export type AdCampaignInclude<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    connection?: boolean | PlatformConnectionDefaultArgs<ExtArgs>
    adSets?: boolean | AdCampaign$adSetsArgs<ExtArgs>
    _count?: boolean | AdCampaignCountOutputTypeDefaultArgs<ExtArgs>
  }
  export type AdCampaignIncludeCreateManyAndReturn<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    connection?: boolean | PlatformConnectionDefaultArgs<ExtArgs>
  }

  export type $AdCampaignPayload<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    name: "AdCampaign"
    objects: {
      connection: Prisma.$PlatformConnectionPayload<ExtArgs>
      adSets: Prisma.$AdSetPayload<ExtArgs>[]
    }
    scalars: $Extensions.GetPayloadResult<{
      id: string
      clientId: string
      connectionId: string
      platform: string
      platformCampaignId: string | null
      name: string
      objective: string
      status: string
      budget: Prisma.JsonValue
      targeting: Prisma.JsonValue
      schedule: Prisma.JsonValue | null
      platformData: Prisma.JsonValue | null
      createdAt: Date
      updatedAt: Date
    }, ExtArgs["result"]["adCampaign"]>
    composites: {}
  }

  type AdCampaignGetPayload<S extends boolean | null | undefined | AdCampaignDefaultArgs> = $Result.GetResult<Prisma.$AdCampaignPayload, S>

  type AdCampaignCountArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = 
    Omit<AdCampaignFindManyArgs, 'select' | 'include' | 'distinct'> & {
      select?: AdCampaignCountAggregateInputType | true
    }

  export interface AdCampaignDelegate<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> {
    [K: symbol]: { types: Prisma.TypeMap<ExtArgs>['model']['AdCampaign'], meta: { name: 'AdCampaign' } }
    /**
     * Find zero or one AdCampaign that matches the filter.
     * @param {AdCampaignFindUniqueArgs} args - Arguments to find a AdCampaign
     * @example
     * // Get one AdCampaign
     * const adCampaign = await prisma.adCampaign.findUnique({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findUnique<T extends AdCampaignFindUniqueArgs>(args: SelectSubset<T, AdCampaignFindUniqueArgs<ExtArgs>>): Prisma__AdCampaignClient<$Result.GetResult<Prisma.$AdCampaignPayload<ExtArgs>, T, "findUnique"> | null, null, ExtArgs>

    /**
     * Find one AdCampaign that matches the filter or throw an error with `error.code='P2025'` 
     * if no matches were found.
     * @param {AdCampaignFindUniqueOrThrowArgs} args - Arguments to find a AdCampaign
     * @example
     * // Get one AdCampaign
     * const adCampaign = await prisma.adCampaign.findUniqueOrThrow({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findUniqueOrThrow<T extends AdCampaignFindUniqueOrThrowArgs>(args: SelectSubset<T, AdCampaignFindUniqueOrThrowArgs<ExtArgs>>): Prisma__AdCampaignClient<$Result.GetResult<Prisma.$AdCampaignPayload<ExtArgs>, T, "findUniqueOrThrow">, never, ExtArgs>

    /**
     * Find the first AdCampaign that matches the filter.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {AdCampaignFindFirstArgs} args - Arguments to find a AdCampaign
     * @example
     * // Get one AdCampaign
     * const adCampaign = await prisma.adCampaign.findFirst({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findFirst<T extends AdCampaignFindFirstArgs>(args?: SelectSubset<T, AdCampaignFindFirstArgs<ExtArgs>>): Prisma__AdCampaignClient<$Result.GetResult<Prisma.$AdCampaignPayload<ExtArgs>, T, "findFirst"> | null, null, ExtArgs>

    /**
     * Find the first AdCampaign that matches the filter or
     * throw `PrismaKnownClientError` with `P2025` code if no matches were found.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {AdCampaignFindFirstOrThrowArgs} args - Arguments to find a AdCampaign
     * @example
     * // Get one AdCampaign
     * const adCampaign = await prisma.adCampaign.findFirstOrThrow({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findFirstOrThrow<T extends AdCampaignFindFirstOrThrowArgs>(args?: SelectSubset<T, AdCampaignFindFirstOrThrowArgs<ExtArgs>>): Prisma__AdCampaignClient<$Result.GetResult<Prisma.$AdCampaignPayload<ExtArgs>, T, "findFirstOrThrow">, never, ExtArgs>

    /**
     * Find zero or more AdCampaigns that matches the filter.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {AdCampaignFindManyArgs} args - Arguments to filter and select certain fields only.
     * @example
     * // Get all AdCampaigns
     * const adCampaigns = await prisma.adCampaign.findMany()
     * 
     * // Get first 10 AdCampaigns
     * const adCampaigns = await prisma.adCampaign.findMany({ take: 10 })
     * 
     * // Only select the `id`
     * const adCampaignWithIdOnly = await prisma.adCampaign.findMany({ select: { id: true } })
     * 
     */
    findMany<T extends AdCampaignFindManyArgs>(args?: SelectSubset<T, AdCampaignFindManyArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$AdCampaignPayload<ExtArgs>, T, "findMany">>

    /**
     * Create a AdCampaign.
     * @param {AdCampaignCreateArgs} args - Arguments to create a AdCampaign.
     * @example
     * // Create one AdCampaign
     * const AdCampaign = await prisma.adCampaign.create({
     *   data: {
     *     // ... data to create a AdCampaign
     *   }
     * })
     * 
     */
    create<T extends AdCampaignCreateArgs>(args: SelectSubset<T, AdCampaignCreateArgs<ExtArgs>>): Prisma__AdCampaignClient<$Result.GetResult<Prisma.$AdCampaignPayload<ExtArgs>, T, "create">, never, ExtArgs>

    /**
     * Create many AdCampaigns.
     * @param {AdCampaignCreateManyArgs} args - Arguments to create many AdCampaigns.
     * @example
     * // Create many AdCampaigns
     * const adCampaign = await prisma.adCampaign.createMany({
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     *     
     */
    createMany<T extends AdCampaignCreateManyArgs>(args?: SelectSubset<T, AdCampaignCreateManyArgs<ExtArgs>>): Prisma.PrismaPromise<BatchPayload>

    /**
     * Create many AdCampaigns and returns the data saved in the database.
     * @param {AdCampaignCreateManyAndReturnArgs} args - Arguments to create many AdCampaigns.
     * @example
     * // Create many AdCampaigns
     * const adCampaign = await prisma.adCampaign.createManyAndReturn({
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * 
     * // Create many AdCampaigns and only return the `id`
     * const adCampaignWithIdOnly = await prisma.adCampaign.createManyAndReturn({ 
     *   select: { id: true },
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * 
     */
    createManyAndReturn<T extends AdCampaignCreateManyAndReturnArgs>(args?: SelectSubset<T, AdCampaignCreateManyAndReturnArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$AdCampaignPayload<ExtArgs>, T, "createManyAndReturn">>

    /**
     * Delete a AdCampaign.
     * @param {AdCampaignDeleteArgs} args - Arguments to delete one AdCampaign.
     * @example
     * // Delete one AdCampaign
     * const AdCampaign = await prisma.adCampaign.delete({
     *   where: {
     *     // ... filter to delete one AdCampaign
     *   }
     * })
     * 
     */
    delete<T extends AdCampaignDeleteArgs>(args: SelectSubset<T, AdCampaignDeleteArgs<ExtArgs>>): Prisma__AdCampaignClient<$Result.GetResult<Prisma.$AdCampaignPayload<ExtArgs>, T, "delete">, never, ExtArgs>

    /**
     * Update one AdCampaign.
     * @param {AdCampaignUpdateArgs} args - Arguments to update one AdCampaign.
     * @example
     * // Update one AdCampaign
     * const adCampaign = await prisma.adCampaign.update({
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: {
     *     // ... provide data here
     *   }
     * })
     * 
     */
    update<T extends AdCampaignUpdateArgs>(args: SelectSubset<T, AdCampaignUpdateArgs<ExtArgs>>): Prisma__AdCampaignClient<$Result.GetResult<Prisma.$AdCampaignPayload<ExtArgs>, T, "update">, never, ExtArgs>

    /**
     * Delete zero or more AdCampaigns.
     * @param {AdCampaignDeleteManyArgs} args - Arguments to filter AdCampaigns to delete.
     * @example
     * // Delete a few AdCampaigns
     * const { count } = await prisma.adCampaign.deleteMany({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     * 
     */
    deleteMany<T extends AdCampaignDeleteManyArgs>(args?: SelectSubset<T, AdCampaignDeleteManyArgs<ExtArgs>>): Prisma.PrismaPromise<BatchPayload>

    /**
     * Update zero or more AdCampaigns.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {AdCampaignUpdateManyArgs} args - Arguments to update one or more rows.
     * @example
     * // Update many AdCampaigns
     * const adCampaign = await prisma.adCampaign.updateMany({
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: {
     *     // ... provide data here
     *   }
     * })
     * 
     */
    updateMany<T extends AdCampaignUpdateManyArgs>(args: SelectSubset<T, AdCampaignUpdateManyArgs<ExtArgs>>): Prisma.PrismaPromise<BatchPayload>

    /**
     * Create or update one AdCampaign.
     * @param {AdCampaignUpsertArgs} args - Arguments to update or create a AdCampaign.
     * @example
     * // Update or create a AdCampaign
     * const adCampaign = await prisma.adCampaign.upsert({
     *   create: {
     *     // ... data to create a AdCampaign
     *   },
     *   update: {
     *     // ... in case it already exists, update
     *   },
     *   where: {
     *     // ... the filter for the AdCampaign we want to update
     *   }
     * })
     */
    upsert<T extends AdCampaignUpsertArgs>(args: SelectSubset<T, AdCampaignUpsertArgs<ExtArgs>>): Prisma__AdCampaignClient<$Result.GetResult<Prisma.$AdCampaignPayload<ExtArgs>, T, "upsert">, never, ExtArgs>


    /**
     * Count the number of AdCampaigns.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {AdCampaignCountArgs} args - Arguments to filter AdCampaigns to count.
     * @example
     * // Count the number of AdCampaigns
     * const count = await prisma.adCampaign.count({
     *   where: {
     *     // ... the filter for the AdCampaigns we want to count
     *   }
     * })
    **/
    count<T extends AdCampaignCountArgs>(
      args?: Subset<T, AdCampaignCountArgs>,
    ): Prisma.PrismaPromise<
      T extends $Utils.Record<'select', any>
        ? T['select'] extends true
          ? number
          : GetScalarType<T['select'], AdCampaignCountAggregateOutputType>
        : number
    >

    /**
     * Allows you to perform aggregations operations on a AdCampaign.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {AdCampaignAggregateArgs} args - Select which aggregations you would like to apply and on what fields.
     * @example
     * // Ordered by age ascending
     * // Where email contains prisma.io
     * // Limited to the 10 users
     * const aggregations = await prisma.user.aggregate({
     *   _avg: {
     *     age: true,
     *   },
     *   where: {
     *     email: {
     *       contains: "prisma.io",
     *     },
     *   },
     *   orderBy: {
     *     age: "asc",
     *   },
     *   take: 10,
     * })
    **/
    aggregate<T extends AdCampaignAggregateArgs>(args: Subset<T, AdCampaignAggregateArgs>): Prisma.PrismaPromise<GetAdCampaignAggregateType<T>>

    /**
     * Group by AdCampaign.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {AdCampaignGroupByArgs} args - Group by arguments.
     * @example
     * // Group by city, order by createdAt, get count
     * const result = await prisma.user.groupBy({
     *   by: ['city', 'createdAt'],
     *   orderBy: {
     *     createdAt: true
     *   },
     *   _count: {
     *     _all: true
     *   },
     * })
     * 
    **/
    groupBy<
      T extends AdCampaignGroupByArgs,
      HasSelectOrTake extends Or<
        Extends<'skip', Keys<T>>,
        Extends<'take', Keys<T>>
      >,
      OrderByArg extends True extends HasSelectOrTake
        ? { orderBy: AdCampaignGroupByArgs['orderBy'] }
        : { orderBy?: AdCampaignGroupByArgs['orderBy'] },
      OrderFields extends ExcludeUnderscoreKeys<Keys<MaybeTupleToUnion<T['orderBy']>>>,
      ByFields extends MaybeTupleToUnion<T['by']>,
      ByValid extends Has<ByFields, OrderFields>,
      HavingFields extends GetHavingFields<T['having']>,
      HavingValid extends Has<ByFields, HavingFields>,
      ByEmpty extends T['by'] extends never[] ? True : False,
      InputErrors extends ByEmpty extends True
      ? `Error: "by" must not be empty.`
      : HavingValid extends False
      ? {
          [P in HavingFields]: P extends ByFields
            ? never
            : P extends string
            ? `Error: Field "${P}" used in "having" needs to be provided in "by".`
            : [
                Error,
                'Field ',
                P,
                ` in "having" needs to be provided in "by"`,
              ]
        }[HavingFields]
      : 'take' extends Keys<T>
      ? 'orderBy' extends Keys<T>
        ? ByValid extends True
          ? {}
          : {
              [P in OrderFields]: P extends ByFields
                ? never
                : `Error: Field "${P}" in "orderBy" needs to be provided in "by"`
            }[OrderFields]
        : 'Error: If you provide "take", you also need to provide "orderBy"'
      : 'skip' extends Keys<T>
      ? 'orderBy' extends Keys<T>
        ? ByValid extends True
          ? {}
          : {
              [P in OrderFields]: P extends ByFields
                ? never
                : `Error: Field "${P}" in "orderBy" needs to be provided in "by"`
            }[OrderFields]
        : 'Error: If you provide "skip", you also need to provide "orderBy"'
      : ByValid extends True
      ? {}
      : {
          [P in OrderFields]: P extends ByFields
            ? never
            : `Error: Field "${P}" in "orderBy" needs to be provided in "by"`
        }[OrderFields]
    >(args: SubsetIntersection<T, AdCampaignGroupByArgs, OrderByArg> & InputErrors): {} extends InputErrors ? GetAdCampaignGroupByPayload<T> : Prisma.PrismaPromise<InputErrors>
  /**
   * Fields of the AdCampaign model
   */
  readonly fields: AdCampaignFieldRefs;
  }

  /**
   * The delegate class that acts as a "Promise-like" for AdCampaign.
   * Why is this prefixed with `Prisma__`?
   * Because we want to prevent naming conflicts as mentioned in
   * https://github.com/prisma/prisma-client-js/issues/707
   */
  export interface Prisma__AdCampaignClient<T, Null = never, ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> extends Prisma.PrismaPromise<T> {
    readonly [Symbol.toStringTag]: "PrismaPromise"
    connection<T extends PlatformConnectionDefaultArgs<ExtArgs> = {}>(args?: Subset<T, PlatformConnectionDefaultArgs<ExtArgs>>): Prisma__PlatformConnectionClient<$Result.GetResult<Prisma.$PlatformConnectionPayload<ExtArgs>, T, "findUniqueOrThrow"> | Null, Null, ExtArgs>
    adSets<T extends AdCampaign$adSetsArgs<ExtArgs> = {}>(args?: Subset<T, AdCampaign$adSetsArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$AdSetPayload<ExtArgs>, T, "findMany"> | Null>
    /**
     * Attaches callbacks for the resolution and/or rejection of the Promise.
     * @param onfulfilled The callback to execute when the Promise is resolved.
     * @param onrejected The callback to execute when the Promise is rejected.
     * @returns A Promise for the completion of which ever callback is executed.
     */
    then<TResult1 = T, TResult2 = never>(onfulfilled?: ((value: T) => TResult1 | PromiseLike<TResult1>) | undefined | null, onrejected?: ((reason: any) => TResult2 | PromiseLike<TResult2>) | undefined | null): $Utils.JsPromise<TResult1 | TResult2>
    /**
     * Attaches a callback for only the rejection of the Promise.
     * @param onrejected The callback to execute when the Promise is rejected.
     * @returns A Promise for the completion of the callback.
     */
    catch<TResult = never>(onrejected?: ((reason: any) => TResult | PromiseLike<TResult>) | undefined | null): $Utils.JsPromise<T | TResult>
    /**
     * Attaches a callback that is invoked when the Promise is settled (fulfilled or rejected). The
     * resolved value cannot be modified from the callback.
     * @param onfinally The callback to execute when the Promise is settled (fulfilled or rejected).
     * @returns A Promise for the completion of the callback.
     */
    finally(onfinally?: (() => void) | undefined | null): $Utils.JsPromise<T>
  }




  /**
   * Fields of the AdCampaign model
   */ 
  interface AdCampaignFieldRefs {
    readonly id: FieldRef<"AdCampaign", 'String'>
    readonly clientId: FieldRef<"AdCampaign", 'String'>
    readonly connectionId: FieldRef<"AdCampaign", 'String'>
    readonly platform: FieldRef<"AdCampaign", 'String'>
    readonly platformCampaignId: FieldRef<"AdCampaign", 'String'>
    readonly name: FieldRef<"AdCampaign", 'String'>
    readonly objective: FieldRef<"AdCampaign", 'String'>
    readonly status: FieldRef<"AdCampaign", 'String'>
    readonly budget: FieldRef<"AdCampaign", 'Json'>
    readonly targeting: FieldRef<"AdCampaign", 'Json'>
    readonly schedule: FieldRef<"AdCampaign", 'Json'>
    readonly platformData: FieldRef<"AdCampaign", 'Json'>
    readonly createdAt: FieldRef<"AdCampaign", 'DateTime'>
    readonly updatedAt: FieldRef<"AdCampaign", 'DateTime'>
  }
    

  // Custom InputTypes
  /**
   * AdCampaign findUnique
   */
  export type AdCampaignFindUniqueArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the AdCampaign
     */
    select?: AdCampaignSelect<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: AdCampaignInclude<ExtArgs> | null
    /**
     * Filter, which AdCampaign to fetch.
     */
    where: AdCampaignWhereUniqueInput
  }

  /**
   * AdCampaign findUniqueOrThrow
   */
  export type AdCampaignFindUniqueOrThrowArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the AdCampaign
     */
    select?: AdCampaignSelect<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: AdCampaignInclude<ExtArgs> | null
    /**
     * Filter, which AdCampaign to fetch.
     */
    where: AdCampaignWhereUniqueInput
  }

  /**
   * AdCampaign findFirst
   */
  export type AdCampaignFindFirstArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the AdCampaign
     */
    select?: AdCampaignSelect<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: AdCampaignInclude<ExtArgs> | null
    /**
     * Filter, which AdCampaign to fetch.
     */
    where?: AdCampaignWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of AdCampaigns to fetch.
     */
    orderBy?: AdCampaignOrderByWithRelationInput | AdCampaignOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the position for searching for AdCampaigns.
     */
    cursor?: AdCampaignWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` AdCampaigns from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` AdCampaigns.
     */
    skip?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/distinct Distinct Docs}
     * 
     * Filter by unique combinations of AdCampaigns.
     */
    distinct?: AdCampaignScalarFieldEnum | AdCampaignScalarFieldEnum[]
  }

  /**
   * AdCampaign findFirstOrThrow
   */
  export type AdCampaignFindFirstOrThrowArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the AdCampaign
     */
    select?: AdCampaignSelect<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: AdCampaignInclude<ExtArgs> | null
    /**
     * Filter, which AdCampaign to fetch.
     */
    where?: AdCampaignWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of AdCampaigns to fetch.
     */
    orderBy?: AdCampaignOrderByWithRelationInput | AdCampaignOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the position for searching for AdCampaigns.
     */
    cursor?: AdCampaignWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` AdCampaigns from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` AdCampaigns.
     */
    skip?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/distinct Distinct Docs}
     * 
     * Filter by unique combinations of AdCampaigns.
     */
    distinct?: AdCampaignScalarFieldEnum | AdCampaignScalarFieldEnum[]
  }

  /**
   * AdCampaign findMany
   */
  export type AdCampaignFindManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the AdCampaign
     */
    select?: AdCampaignSelect<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: AdCampaignInclude<ExtArgs> | null
    /**
     * Filter, which AdCampaigns to fetch.
     */
    where?: AdCampaignWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of AdCampaigns to fetch.
     */
    orderBy?: AdCampaignOrderByWithRelationInput | AdCampaignOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the position for listing AdCampaigns.
     */
    cursor?: AdCampaignWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` AdCampaigns from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` AdCampaigns.
     */
    skip?: number
    distinct?: AdCampaignScalarFieldEnum | AdCampaignScalarFieldEnum[]
  }

  /**
   * AdCampaign create
   */
  export type AdCampaignCreateArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the AdCampaign
     */
    select?: AdCampaignSelect<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: AdCampaignInclude<ExtArgs> | null
    /**
     * The data needed to create a AdCampaign.
     */
    data: XOR<AdCampaignCreateInput, AdCampaignUncheckedCreateInput>
  }

  /**
   * AdCampaign createMany
   */
  export type AdCampaignCreateManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * The data used to create many AdCampaigns.
     */
    data: AdCampaignCreateManyInput | AdCampaignCreateManyInput[]
    skipDuplicates?: boolean
  }

  /**
   * AdCampaign createManyAndReturn
   */
  export type AdCampaignCreateManyAndReturnArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the AdCampaign
     */
    select?: AdCampaignSelectCreateManyAndReturn<ExtArgs> | null
    /**
     * The data used to create many AdCampaigns.
     */
    data: AdCampaignCreateManyInput | AdCampaignCreateManyInput[]
    skipDuplicates?: boolean
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: AdCampaignIncludeCreateManyAndReturn<ExtArgs> | null
  }

  /**
   * AdCampaign update
   */
  export type AdCampaignUpdateArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the AdCampaign
     */
    select?: AdCampaignSelect<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: AdCampaignInclude<ExtArgs> | null
    /**
     * The data needed to update a AdCampaign.
     */
    data: XOR<AdCampaignUpdateInput, AdCampaignUncheckedUpdateInput>
    /**
     * Choose, which AdCampaign to update.
     */
    where: AdCampaignWhereUniqueInput
  }

  /**
   * AdCampaign updateMany
   */
  export type AdCampaignUpdateManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * The data used to update AdCampaigns.
     */
    data: XOR<AdCampaignUpdateManyMutationInput, AdCampaignUncheckedUpdateManyInput>
    /**
     * Filter which AdCampaigns to update
     */
    where?: AdCampaignWhereInput
  }

  /**
   * AdCampaign upsert
   */
  export type AdCampaignUpsertArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the AdCampaign
     */
    select?: AdCampaignSelect<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: AdCampaignInclude<ExtArgs> | null
    /**
     * The filter to search for the AdCampaign to update in case it exists.
     */
    where: AdCampaignWhereUniqueInput
    /**
     * In case the AdCampaign found by the `where` argument doesn't exist, create a new AdCampaign with this data.
     */
    create: XOR<AdCampaignCreateInput, AdCampaignUncheckedCreateInput>
    /**
     * In case the AdCampaign was found with the provided `where` argument, update it with this data.
     */
    update: XOR<AdCampaignUpdateInput, AdCampaignUncheckedUpdateInput>
  }

  /**
   * AdCampaign delete
   */
  export type AdCampaignDeleteArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the AdCampaign
     */
    select?: AdCampaignSelect<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: AdCampaignInclude<ExtArgs> | null
    /**
     * Filter which AdCampaign to delete.
     */
    where: AdCampaignWhereUniqueInput
  }

  /**
   * AdCampaign deleteMany
   */
  export type AdCampaignDeleteManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Filter which AdCampaigns to delete
     */
    where?: AdCampaignWhereInput
  }

  /**
   * AdCampaign.adSets
   */
  export type AdCampaign$adSetsArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the AdSet
     */
    select?: AdSetSelect<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: AdSetInclude<ExtArgs> | null
    where?: AdSetWhereInput
    orderBy?: AdSetOrderByWithRelationInput | AdSetOrderByWithRelationInput[]
    cursor?: AdSetWhereUniqueInput
    take?: number
    skip?: number
    distinct?: AdSetScalarFieldEnum | AdSetScalarFieldEnum[]
  }

  /**
   * AdCampaign without action
   */
  export type AdCampaignDefaultArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the AdCampaign
     */
    select?: AdCampaignSelect<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: AdCampaignInclude<ExtArgs> | null
  }


  /**
   * Model AdSet
   */

  export type AggregateAdSet = {
    _count: AdSetCountAggregateOutputType | null
    _min: AdSetMinAggregateOutputType | null
    _max: AdSetMaxAggregateOutputType | null
  }

  export type AdSetMinAggregateOutputType = {
    id: string | null
    campaignId: string | null
    name: string | null
    platformAdSetId: string | null
    status: string | null
    createdAt: Date | null
    updatedAt: Date | null
  }

  export type AdSetMaxAggregateOutputType = {
    id: string | null
    campaignId: string | null
    name: string | null
    platformAdSetId: string | null
    status: string | null
    createdAt: Date | null
    updatedAt: Date | null
  }

  export type AdSetCountAggregateOutputType = {
    id: number
    campaignId: number
    name: number
    platformAdSetId: number
    budget: number
    targeting: number
    status: number
    createdAt: number
    updatedAt: number
    _all: number
  }


  export type AdSetMinAggregateInputType = {
    id?: true
    campaignId?: true
    name?: true
    platformAdSetId?: true
    status?: true
    createdAt?: true
    updatedAt?: true
  }

  export type AdSetMaxAggregateInputType = {
    id?: true
    campaignId?: true
    name?: true
    platformAdSetId?: true
    status?: true
    createdAt?: true
    updatedAt?: true
  }

  export type AdSetCountAggregateInputType = {
    id?: true
    campaignId?: true
    name?: true
    platformAdSetId?: true
    budget?: true
    targeting?: true
    status?: true
    createdAt?: true
    updatedAt?: true
    _all?: true
  }

  export type AdSetAggregateArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Filter which AdSet to aggregate.
     */
    where?: AdSetWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of AdSets to fetch.
     */
    orderBy?: AdSetOrderByWithRelationInput | AdSetOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the start position
     */
    cursor?: AdSetWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` AdSets from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` AdSets.
     */
    skip?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Count returned AdSets
    **/
    _count?: true | AdSetCountAggregateInputType
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Select which fields to find the minimum value
    **/
    _min?: AdSetMinAggregateInputType
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Select which fields to find the maximum value
    **/
    _max?: AdSetMaxAggregateInputType
  }

  export type GetAdSetAggregateType<T extends AdSetAggregateArgs> = {
        [P in keyof T & keyof AggregateAdSet]: P extends '_count' | 'count'
      ? T[P] extends true
        ? number
        : GetScalarType<T[P], AggregateAdSet[P]>
      : GetScalarType<T[P], AggregateAdSet[P]>
  }




  export type AdSetGroupByArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    where?: AdSetWhereInput
    orderBy?: AdSetOrderByWithAggregationInput | AdSetOrderByWithAggregationInput[]
    by: AdSetScalarFieldEnum[] | AdSetScalarFieldEnum
    having?: AdSetScalarWhereWithAggregatesInput
    take?: number
    skip?: number
    _count?: AdSetCountAggregateInputType | true
    _min?: AdSetMinAggregateInputType
    _max?: AdSetMaxAggregateInputType
  }

  export type AdSetGroupByOutputType = {
    id: string
    campaignId: string
    name: string
    platformAdSetId: string | null
    budget: JsonValue | null
    targeting: JsonValue | null
    status: string
    createdAt: Date
    updatedAt: Date
    _count: AdSetCountAggregateOutputType | null
    _min: AdSetMinAggregateOutputType | null
    _max: AdSetMaxAggregateOutputType | null
  }

  type GetAdSetGroupByPayload<T extends AdSetGroupByArgs> = Prisma.PrismaPromise<
    Array<
      PickEnumerable<AdSetGroupByOutputType, T['by']> &
        {
          [P in ((keyof T) & (keyof AdSetGroupByOutputType))]: P extends '_count'
            ? T[P] extends boolean
              ? number
              : GetScalarType<T[P], AdSetGroupByOutputType[P]>
            : GetScalarType<T[P], AdSetGroupByOutputType[P]>
        }
      >
    >


  export type AdSetSelect<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetSelect<{
    id?: boolean
    campaignId?: boolean
    name?: boolean
    platformAdSetId?: boolean
    budget?: boolean
    targeting?: boolean
    status?: boolean
    createdAt?: boolean
    updatedAt?: boolean
    campaign?: boolean | AdCampaignDefaultArgs<ExtArgs>
    ads?: boolean | AdSet$adsArgs<ExtArgs>
    _count?: boolean | AdSetCountOutputTypeDefaultArgs<ExtArgs>
  }, ExtArgs["result"]["adSet"]>

  export type AdSetSelectCreateManyAndReturn<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetSelect<{
    id?: boolean
    campaignId?: boolean
    name?: boolean
    platformAdSetId?: boolean
    budget?: boolean
    targeting?: boolean
    status?: boolean
    createdAt?: boolean
    updatedAt?: boolean
    campaign?: boolean | AdCampaignDefaultArgs<ExtArgs>
  }, ExtArgs["result"]["adSet"]>

  export type AdSetSelectScalar = {
    id?: boolean
    campaignId?: boolean
    name?: boolean
    platformAdSetId?: boolean
    budget?: boolean
    targeting?: boolean
    status?: boolean
    createdAt?: boolean
    updatedAt?: boolean
  }

  export type AdSetInclude<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    campaign?: boolean | AdCampaignDefaultArgs<ExtArgs>
    ads?: boolean | AdSet$adsArgs<ExtArgs>
    _count?: boolean | AdSetCountOutputTypeDefaultArgs<ExtArgs>
  }
  export type AdSetIncludeCreateManyAndReturn<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    campaign?: boolean | AdCampaignDefaultArgs<ExtArgs>
  }

  export type $AdSetPayload<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    name: "AdSet"
    objects: {
      campaign: Prisma.$AdCampaignPayload<ExtArgs>
      ads: Prisma.$AdPayload<ExtArgs>[]
    }
    scalars: $Extensions.GetPayloadResult<{
      id: string
      campaignId: string
      name: string
      platformAdSetId: string | null
      budget: Prisma.JsonValue | null
      targeting: Prisma.JsonValue | null
      status: string
      createdAt: Date
      updatedAt: Date
    }, ExtArgs["result"]["adSet"]>
    composites: {}
  }

  type AdSetGetPayload<S extends boolean | null | undefined | AdSetDefaultArgs> = $Result.GetResult<Prisma.$AdSetPayload, S>

  type AdSetCountArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = 
    Omit<AdSetFindManyArgs, 'select' | 'include' | 'distinct'> & {
      select?: AdSetCountAggregateInputType | true
    }

  export interface AdSetDelegate<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> {
    [K: symbol]: { types: Prisma.TypeMap<ExtArgs>['model']['AdSet'], meta: { name: 'AdSet' } }
    /**
     * Find zero or one AdSet that matches the filter.
     * @param {AdSetFindUniqueArgs} args - Arguments to find a AdSet
     * @example
     * // Get one AdSet
     * const adSet = await prisma.adSet.findUnique({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findUnique<T extends AdSetFindUniqueArgs>(args: SelectSubset<T, AdSetFindUniqueArgs<ExtArgs>>): Prisma__AdSetClient<$Result.GetResult<Prisma.$AdSetPayload<ExtArgs>, T, "findUnique"> | null, null, ExtArgs>

    /**
     * Find one AdSet that matches the filter or throw an error with `error.code='P2025'` 
     * if no matches were found.
     * @param {AdSetFindUniqueOrThrowArgs} args - Arguments to find a AdSet
     * @example
     * // Get one AdSet
     * const adSet = await prisma.adSet.findUniqueOrThrow({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findUniqueOrThrow<T extends AdSetFindUniqueOrThrowArgs>(args: SelectSubset<T, AdSetFindUniqueOrThrowArgs<ExtArgs>>): Prisma__AdSetClient<$Result.GetResult<Prisma.$AdSetPayload<ExtArgs>, T, "findUniqueOrThrow">, never, ExtArgs>

    /**
     * Find the first AdSet that matches the filter.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {AdSetFindFirstArgs} args - Arguments to find a AdSet
     * @example
     * // Get one AdSet
     * const adSet = await prisma.adSet.findFirst({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findFirst<T extends AdSetFindFirstArgs>(args?: SelectSubset<T, AdSetFindFirstArgs<ExtArgs>>): Prisma__AdSetClient<$Result.GetResult<Prisma.$AdSetPayload<ExtArgs>, T, "findFirst"> | null, null, ExtArgs>

    /**
     * Find the first AdSet that matches the filter or
     * throw `PrismaKnownClientError` with `P2025` code if no matches were found.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {AdSetFindFirstOrThrowArgs} args - Arguments to find a AdSet
     * @example
     * // Get one AdSet
     * const adSet = await prisma.adSet.findFirstOrThrow({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findFirstOrThrow<T extends AdSetFindFirstOrThrowArgs>(args?: SelectSubset<T, AdSetFindFirstOrThrowArgs<ExtArgs>>): Prisma__AdSetClient<$Result.GetResult<Prisma.$AdSetPayload<ExtArgs>, T, "findFirstOrThrow">, never, ExtArgs>

    /**
     * Find zero or more AdSets that matches the filter.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {AdSetFindManyArgs} args - Arguments to filter and select certain fields only.
     * @example
     * // Get all AdSets
     * const adSets = await prisma.adSet.findMany()
     * 
     * // Get first 10 AdSets
     * const adSets = await prisma.adSet.findMany({ take: 10 })
     * 
     * // Only select the `id`
     * const adSetWithIdOnly = await prisma.adSet.findMany({ select: { id: true } })
     * 
     */
    findMany<T extends AdSetFindManyArgs>(args?: SelectSubset<T, AdSetFindManyArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$AdSetPayload<ExtArgs>, T, "findMany">>

    /**
     * Create a AdSet.
     * @param {AdSetCreateArgs} args - Arguments to create a AdSet.
     * @example
     * // Create one AdSet
     * const AdSet = await prisma.adSet.create({
     *   data: {
     *     // ... data to create a AdSet
     *   }
     * })
     * 
     */
    create<T extends AdSetCreateArgs>(args: SelectSubset<T, AdSetCreateArgs<ExtArgs>>): Prisma__AdSetClient<$Result.GetResult<Prisma.$AdSetPayload<ExtArgs>, T, "create">, never, ExtArgs>

    /**
     * Create many AdSets.
     * @param {AdSetCreateManyArgs} args - Arguments to create many AdSets.
     * @example
     * // Create many AdSets
     * const adSet = await prisma.adSet.createMany({
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     *     
     */
    createMany<T extends AdSetCreateManyArgs>(args?: SelectSubset<T, AdSetCreateManyArgs<ExtArgs>>): Prisma.PrismaPromise<BatchPayload>

    /**
     * Create many AdSets and returns the data saved in the database.
     * @param {AdSetCreateManyAndReturnArgs} args - Arguments to create many AdSets.
     * @example
     * // Create many AdSets
     * const adSet = await prisma.adSet.createManyAndReturn({
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * 
     * // Create many AdSets and only return the `id`
     * const adSetWithIdOnly = await prisma.adSet.createManyAndReturn({ 
     *   select: { id: true },
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * 
     */
    createManyAndReturn<T extends AdSetCreateManyAndReturnArgs>(args?: SelectSubset<T, AdSetCreateManyAndReturnArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$AdSetPayload<ExtArgs>, T, "createManyAndReturn">>

    /**
     * Delete a AdSet.
     * @param {AdSetDeleteArgs} args - Arguments to delete one AdSet.
     * @example
     * // Delete one AdSet
     * const AdSet = await prisma.adSet.delete({
     *   where: {
     *     // ... filter to delete one AdSet
     *   }
     * })
     * 
     */
    delete<T extends AdSetDeleteArgs>(args: SelectSubset<T, AdSetDeleteArgs<ExtArgs>>): Prisma__AdSetClient<$Result.GetResult<Prisma.$AdSetPayload<ExtArgs>, T, "delete">, never, ExtArgs>

    /**
     * Update one AdSet.
     * @param {AdSetUpdateArgs} args - Arguments to update one AdSet.
     * @example
     * // Update one AdSet
     * const adSet = await prisma.adSet.update({
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: {
     *     // ... provide data here
     *   }
     * })
     * 
     */
    update<T extends AdSetUpdateArgs>(args: SelectSubset<T, AdSetUpdateArgs<ExtArgs>>): Prisma__AdSetClient<$Result.GetResult<Prisma.$AdSetPayload<ExtArgs>, T, "update">, never, ExtArgs>

    /**
     * Delete zero or more AdSets.
     * @param {AdSetDeleteManyArgs} args - Arguments to filter AdSets to delete.
     * @example
     * // Delete a few AdSets
     * const { count } = await prisma.adSet.deleteMany({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     * 
     */
    deleteMany<T extends AdSetDeleteManyArgs>(args?: SelectSubset<T, AdSetDeleteManyArgs<ExtArgs>>): Prisma.PrismaPromise<BatchPayload>

    /**
     * Update zero or more AdSets.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {AdSetUpdateManyArgs} args - Arguments to update one or more rows.
     * @example
     * // Update many AdSets
     * const adSet = await prisma.adSet.updateMany({
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: {
     *     // ... provide data here
     *   }
     * })
     * 
     */
    updateMany<T extends AdSetUpdateManyArgs>(args: SelectSubset<T, AdSetUpdateManyArgs<ExtArgs>>): Prisma.PrismaPromise<BatchPayload>

    /**
     * Create or update one AdSet.
     * @param {AdSetUpsertArgs} args - Arguments to update or create a AdSet.
     * @example
     * // Update or create a AdSet
     * const adSet = await prisma.adSet.upsert({
     *   create: {
     *     // ... data to create a AdSet
     *   },
     *   update: {
     *     // ... in case it already exists, update
     *   },
     *   where: {
     *     // ... the filter for the AdSet we want to update
     *   }
     * })
     */
    upsert<T extends AdSetUpsertArgs>(args: SelectSubset<T, AdSetUpsertArgs<ExtArgs>>): Prisma__AdSetClient<$Result.GetResult<Prisma.$AdSetPayload<ExtArgs>, T, "upsert">, never, ExtArgs>


    /**
     * Count the number of AdSets.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {AdSetCountArgs} args - Arguments to filter AdSets to count.
     * @example
     * // Count the number of AdSets
     * const count = await prisma.adSet.count({
     *   where: {
     *     // ... the filter for the AdSets we want to count
     *   }
     * })
    **/
    count<T extends AdSetCountArgs>(
      args?: Subset<T, AdSetCountArgs>,
    ): Prisma.PrismaPromise<
      T extends $Utils.Record<'select', any>
        ? T['select'] extends true
          ? number
          : GetScalarType<T['select'], AdSetCountAggregateOutputType>
        : number
    >

    /**
     * Allows you to perform aggregations operations on a AdSet.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {AdSetAggregateArgs} args - Select which aggregations you would like to apply and on what fields.
     * @example
     * // Ordered by age ascending
     * // Where email contains prisma.io
     * // Limited to the 10 users
     * const aggregations = await prisma.user.aggregate({
     *   _avg: {
     *     age: true,
     *   },
     *   where: {
     *     email: {
     *       contains: "prisma.io",
     *     },
     *   },
     *   orderBy: {
     *     age: "asc",
     *   },
     *   take: 10,
     * })
    **/
    aggregate<T extends AdSetAggregateArgs>(args: Subset<T, AdSetAggregateArgs>): Prisma.PrismaPromise<GetAdSetAggregateType<T>>

    /**
     * Group by AdSet.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {AdSetGroupByArgs} args - Group by arguments.
     * @example
     * // Group by city, order by createdAt, get count
     * const result = await prisma.user.groupBy({
     *   by: ['city', 'createdAt'],
     *   orderBy: {
     *     createdAt: true
     *   },
     *   _count: {
     *     _all: true
     *   },
     * })
     * 
    **/
    groupBy<
      T extends AdSetGroupByArgs,
      HasSelectOrTake extends Or<
        Extends<'skip', Keys<T>>,
        Extends<'take', Keys<T>>
      >,
      OrderByArg extends True extends HasSelectOrTake
        ? { orderBy: AdSetGroupByArgs['orderBy'] }
        : { orderBy?: AdSetGroupByArgs['orderBy'] },
      OrderFields extends ExcludeUnderscoreKeys<Keys<MaybeTupleToUnion<T['orderBy']>>>,
      ByFields extends MaybeTupleToUnion<T['by']>,
      ByValid extends Has<ByFields, OrderFields>,
      HavingFields extends GetHavingFields<T['having']>,
      HavingValid extends Has<ByFields, HavingFields>,
      ByEmpty extends T['by'] extends never[] ? True : False,
      InputErrors extends ByEmpty extends True
      ? `Error: "by" must not be empty.`
      : HavingValid extends False
      ? {
          [P in HavingFields]: P extends ByFields
            ? never
            : P extends string
            ? `Error: Field "${P}" used in "having" needs to be provided in "by".`
            : [
                Error,
                'Field ',
                P,
                ` in "having" needs to be provided in "by"`,
              ]
        }[HavingFields]
      : 'take' extends Keys<T>
      ? 'orderBy' extends Keys<T>
        ? ByValid extends True
          ? {}
          : {
              [P in OrderFields]: P extends ByFields
                ? never
                : `Error: Field "${P}" in "orderBy" needs to be provided in "by"`
            }[OrderFields]
        : 'Error: If you provide "take", you also need to provide "orderBy"'
      : 'skip' extends Keys<T>
      ? 'orderBy' extends Keys<T>
        ? ByValid extends True
          ? {}
          : {
              [P in OrderFields]: P extends ByFields
                ? never
                : `Error: Field "${P}" in "orderBy" needs to be provided in "by"`
            }[OrderFields]
        : 'Error: If you provide "skip", you also need to provide "orderBy"'
      : ByValid extends True
      ? {}
      : {
          [P in OrderFields]: P extends ByFields
            ? never
            : `Error: Field "${P}" in "orderBy" needs to be provided in "by"`
        }[OrderFields]
    >(args: SubsetIntersection<T, AdSetGroupByArgs, OrderByArg> & InputErrors): {} extends InputErrors ? GetAdSetGroupByPayload<T> : Prisma.PrismaPromise<InputErrors>
  /**
   * Fields of the AdSet model
   */
  readonly fields: AdSetFieldRefs;
  }

  /**
   * The delegate class that acts as a "Promise-like" for AdSet.
   * Why is this prefixed with `Prisma__`?
   * Because we want to prevent naming conflicts as mentioned in
   * https://github.com/prisma/prisma-client-js/issues/707
   */
  export interface Prisma__AdSetClient<T, Null = never, ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> extends Prisma.PrismaPromise<T> {
    readonly [Symbol.toStringTag]: "PrismaPromise"
    campaign<T extends AdCampaignDefaultArgs<ExtArgs> = {}>(args?: Subset<T, AdCampaignDefaultArgs<ExtArgs>>): Prisma__AdCampaignClient<$Result.GetResult<Prisma.$AdCampaignPayload<ExtArgs>, T, "findUniqueOrThrow"> | Null, Null, ExtArgs>
    ads<T extends AdSet$adsArgs<ExtArgs> = {}>(args?: Subset<T, AdSet$adsArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$AdPayload<ExtArgs>, T, "findMany"> | Null>
    /**
     * Attaches callbacks for the resolution and/or rejection of the Promise.
     * @param onfulfilled The callback to execute when the Promise is resolved.
     * @param onrejected The callback to execute when the Promise is rejected.
     * @returns A Promise for the completion of which ever callback is executed.
     */
    then<TResult1 = T, TResult2 = never>(onfulfilled?: ((value: T) => TResult1 | PromiseLike<TResult1>) | undefined | null, onrejected?: ((reason: any) => TResult2 | PromiseLike<TResult2>) | undefined | null): $Utils.JsPromise<TResult1 | TResult2>
    /**
     * Attaches a callback for only the rejection of the Promise.
     * @param onrejected The callback to execute when the Promise is rejected.
     * @returns A Promise for the completion of the callback.
     */
    catch<TResult = never>(onrejected?: ((reason: any) => TResult | PromiseLike<TResult>) | undefined | null): $Utils.JsPromise<T | TResult>
    /**
     * Attaches a callback that is invoked when the Promise is settled (fulfilled or rejected). The
     * resolved value cannot be modified from the callback.
     * @param onfinally The callback to execute when the Promise is settled (fulfilled or rejected).
     * @returns A Promise for the completion of the callback.
     */
    finally(onfinally?: (() => void) | undefined | null): $Utils.JsPromise<T>
  }




  /**
   * Fields of the AdSet model
   */ 
  interface AdSetFieldRefs {
    readonly id: FieldRef<"AdSet", 'String'>
    readonly campaignId: FieldRef<"AdSet", 'String'>
    readonly name: FieldRef<"AdSet", 'String'>
    readonly platformAdSetId: FieldRef<"AdSet", 'String'>
    readonly budget: FieldRef<"AdSet", 'Json'>
    readonly targeting: FieldRef<"AdSet", 'Json'>
    readonly status: FieldRef<"AdSet", 'String'>
    readonly createdAt: FieldRef<"AdSet", 'DateTime'>
    readonly updatedAt: FieldRef<"AdSet", 'DateTime'>
  }
    

  // Custom InputTypes
  /**
   * AdSet findUnique
   */
  export type AdSetFindUniqueArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the AdSet
     */
    select?: AdSetSelect<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: AdSetInclude<ExtArgs> | null
    /**
     * Filter, which AdSet to fetch.
     */
    where: AdSetWhereUniqueInput
  }

  /**
   * AdSet findUniqueOrThrow
   */
  export type AdSetFindUniqueOrThrowArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the AdSet
     */
    select?: AdSetSelect<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: AdSetInclude<ExtArgs> | null
    /**
     * Filter, which AdSet to fetch.
     */
    where: AdSetWhereUniqueInput
  }

  /**
   * AdSet findFirst
   */
  export type AdSetFindFirstArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the AdSet
     */
    select?: AdSetSelect<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: AdSetInclude<ExtArgs> | null
    /**
     * Filter, which AdSet to fetch.
     */
    where?: AdSetWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of AdSets to fetch.
     */
    orderBy?: AdSetOrderByWithRelationInput | AdSetOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the position for searching for AdSets.
     */
    cursor?: AdSetWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` AdSets from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` AdSets.
     */
    skip?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/distinct Distinct Docs}
     * 
     * Filter by unique combinations of AdSets.
     */
    distinct?: AdSetScalarFieldEnum | AdSetScalarFieldEnum[]
  }

  /**
   * AdSet findFirstOrThrow
   */
  export type AdSetFindFirstOrThrowArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the AdSet
     */
    select?: AdSetSelect<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: AdSetInclude<ExtArgs> | null
    /**
     * Filter, which AdSet to fetch.
     */
    where?: AdSetWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of AdSets to fetch.
     */
    orderBy?: AdSetOrderByWithRelationInput | AdSetOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the position for searching for AdSets.
     */
    cursor?: AdSetWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` AdSets from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` AdSets.
     */
    skip?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/distinct Distinct Docs}
     * 
     * Filter by unique combinations of AdSets.
     */
    distinct?: AdSetScalarFieldEnum | AdSetScalarFieldEnum[]
  }

  /**
   * AdSet findMany
   */
  export type AdSetFindManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the AdSet
     */
    select?: AdSetSelect<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: AdSetInclude<ExtArgs> | null
    /**
     * Filter, which AdSets to fetch.
     */
    where?: AdSetWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of AdSets to fetch.
     */
    orderBy?: AdSetOrderByWithRelationInput | AdSetOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the position for listing AdSets.
     */
    cursor?: AdSetWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` AdSets from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` AdSets.
     */
    skip?: number
    distinct?: AdSetScalarFieldEnum | AdSetScalarFieldEnum[]
  }

  /**
   * AdSet create
   */
  export type AdSetCreateArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the AdSet
     */
    select?: AdSetSelect<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: AdSetInclude<ExtArgs> | null
    /**
     * The data needed to create a AdSet.
     */
    data: XOR<AdSetCreateInput, AdSetUncheckedCreateInput>
  }

  /**
   * AdSet createMany
   */
  export type AdSetCreateManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * The data used to create many AdSets.
     */
    data: AdSetCreateManyInput | AdSetCreateManyInput[]
    skipDuplicates?: boolean
  }

  /**
   * AdSet createManyAndReturn
   */
  export type AdSetCreateManyAndReturnArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the AdSet
     */
    select?: AdSetSelectCreateManyAndReturn<ExtArgs> | null
    /**
     * The data used to create many AdSets.
     */
    data: AdSetCreateManyInput | AdSetCreateManyInput[]
    skipDuplicates?: boolean
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: AdSetIncludeCreateManyAndReturn<ExtArgs> | null
  }

  /**
   * AdSet update
   */
  export type AdSetUpdateArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the AdSet
     */
    select?: AdSetSelect<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: AdSetInclude<ExtArgs> | null
    /**
     * The data needed to update a AdSet.
     */
    data: XOR<AdSetUpdateInput, AdSetUncheckedUpdateInput>
    /**
     * Choose, which AdSet to update.
     */
    where: AdSetWhereUniqueInput
  }

  /**
   * AdSet updateMany
   */
  export type AdSetUpdateManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * The data used to update AdSets.
     */
    data: XOR<AdSetUpdateManyMutationInput, AdSetUncheckedUpdateManyInput>
    /**
     * Filter which AdSets to update
     */
    where?: AdSetWhereInput
  }

  /**
   * AdSet upsert
   */
  export type AdSetUpsertArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the AdSet
     */
    select?: AdSetSelect<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: AdSetInclude<ExtArgs> | null
    /**
     * The filter to search for the AdSet to update in case it exists.
     */
    where: AdSetWhereUniqueInput
    /**
     * In case the AdSet found by the `where` argument doesn't exist, create a new AdSet with this data.
     */
    create: XOR<AdSetCreateInput, AdSetUncheckedCreateInput>
    /**
     * In case the AdSet was found with the provided `where` argument, update it with this data.
     */
    update: XOR<AdSetUpdateInput, AdSetUncheckedUpdateInput>
  }

  /**
   * AdSet delete
   */
  export type AdSetDeleteArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the AdSet
     */
    select?: AdSetSelect<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: AdSetInclude<ExtArgs> | null
    /**
     * Filter which AdSet to delete.
     */
    where: AdSetWhereUniqueInput
  }

  /**
   * AdSet deleteMany
   */
  export type AdSetDeleteManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Filter which AdSets to delete
     */
    where?: AdSetWhereInput
  }

  /**
   * AdSet.ads
   */
  export type AdSet$adsArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Ad
     */
    select?: AdSelect<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: AdInclude<ExtArgs> | null
    where?: AdWhereInput
    orderBy?: AdOrderByWithRelationInput | AdOrderByWithRelationInput[]
    cursor?: AdWhereUniqueInput
    take?: number
    skip?: number
    distinct?: AdScalarFieldEnum | AdScalarFieldEnum[]
  }

  /**
   * AdSet without action
   */
  export type AdSetDefaultArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the AdSet
     */
    select?: AdSetSelect<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: AdSetInclude<ExtArgs> | null
  }


  /**
   * Model Ad
   */

  export type AggregateAd = {
    _count: AdCountAggregateOutputType | null
    _min: AdMinAggregateOutputType | null
    _max: AdMaxAggregateOutputType | null
  }

  export type AdMinAggregateOutputType = {
    id: string | null
    adSetId: string | null
    platformAdId: string | null
    creativeId: string | null
    headline: string | null
    body: string | null
    cta: string | null
    destinationUrl: string | null
    status: string | null
    createdAt: Date | null
    updatedAt: Date | null
  }

  export type AdMaxAggregateOutputType = {
    id: string | null
    adSetId: string | null
    platformAdId: string | null
    creativeId: string | null
    headline: string | null
    body: string | null
    cta: string | null
    destinationUrl: string | null
    status: string | null
    createdAt: Date | null
    updatedAt: Date | null
  }

  export type AdCountAggregateOutputType = {
    id: number
    adSetId: number
    platformAdId: number
    creativeId: number
    headline: number
    body: number
    cta: number
    destinationUrl: number
    status: number
    metrics: number
    createdAt: number
    updatedAt: number
    _all: number
  }


  export type AdMinAggregateInputType = {
    id?: true
    adSetId?: true
    platformAdId?: true
    creativeId?: true
    headline?: true
    body?: true
    cta?: true
    destinationUrl?: true
    status?: true
    createdAt?: true
    updatedAt?: true
  }

  export type AdMaxAggregateInputType = {
    id?: true
    adSetId?: true
    platformAdId?: true
    creativeId?: true
    headline?: true
    body?: true
    cta?: true
    destinationUrl?: true
    status?: true
    createdAt?: true
    updatedAt?: true
  }

  export type AdCountAggregateInputType = {
    id?: true
    adSetId?: true
    platformAdId?: true
    creativeId?: true
    headline?: true
    body?: true
    cta?: true
    destinationUrl?: true
    status?: true
    metrics?: true
    createdAt?: true
    updatedAt?: true
    _all?: true
  }

  export type AdAggregateArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Filter which Ad to aggregate.
     */
    where?: AdWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of Ads to fetch.
     */
    orderBy?: AdOrderByWithRelationInput | AdOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the start position
     */
    cursor?: AdWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` Ads from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` Ads.
     */
    skip?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Count returned Ads
    **/
    _count?: true | AdCountAggregateInputType
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Select which fields to find the minimum value
    **/
    _min?: AdMinAggregateInputType
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Select which fields to find the maximum value
    **/
    _max?: AdMaxAggregateInputType
  }

  export type GetAdAggregateType<T extends AdAggregateArgs> = {
        [P in keyof T & keyof AggregateAd]: P extends '_count' | 'count'
      ? T[P] extends true
        ? number
        : GetScalarType<T[P], AggregateAd[P]>
      : GetScalarType<T[P], AggregateAd[P]>
  }




  export type AdGroupByArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    where?: AdWhereInput
    orderBy?: AdOrderByWithAggregationInput | AdOrderByWithAggregationInput[]
    by: AdScalarFieldEnum[] | AdScalarFieldEnum
    having?: AdScalarWhereWithAggregatesInput
    take?: number
    skip?: number
    _count?: AdCountAggregateInputType | true
    _min?: AdMinAggregateInputType
    _max?: AdMaxAggregateInputType
  }

  export type AdGroupByOutputType = {
    id: string
    adSetId: string
    platformAdId: string | null
    creativeId: string | null
    headline: string | null
    body: string | null
    cta: string | null
    destinationUrl: string | null
    status: string
    metrics: JsonValue | null
    createdAt: Date
    updatedAt: Date
    _count: AdCountAggregateOutputType | null
    _min: AdMinAggregateOutputType | null
    _max: AdMaxAggregateOutputType | null
  }

  type GetAdGroupByPayload<T extends AdGroupByArgs> = Prisma.PrismaPromise<
    Array<
      PickEnumerable<AdGroupByOutputType, T['by']> &
        {
          [P in ((keyof T) & (keyof AdGroupByOutputType))]: P extends '_count'
            ? T[P] extends boolean
              ? number
              : GetScalarType<T[P], AdGroupByOutputType[P]>
            : GetScalarType<T[P], AdGroupByOutputType[P]>
        }
      >
    >


  export type AdSelect<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetSelect<{
    id?: boolean
    adSetId?: boolean
    platformAdId?: boolean
    creativeId?: boolean
    headline?: boolean
    body?: boolean
    cta?: boolean
    destinationUrl?: boolean
    status?: boolean
    metrics?: boolean
    createdAt?: boolean
    updatedAt?: boolean
    adSet?: boolean | AdSetDefaultArgs<ExtArgs>
  }, ExtArgs["result"]["ad"]>

  export type AdSelectCreateManyAndReturn<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetSelect<{
    id?: boolean
    adSetId?: boolean
    platformAdId?: boolean
    creativeId?: boolean
    headline?: boolean
    body?: boolean
    cta?: boolean
    destinationUrl?: boolean
    status?: boolean
    metrics?: boolean
    createdAt?: boolean
    updatedAt?: boolean
    adSet?: boolean | AdSetDefaultArgs<ExtArgs>
  }, ExtArgs["result"]["ad"]>

  export type AdSelectScalar = {
    id?: boolean
    adSetId?: boolean
    platformAdId?: boolean
    creativeId?: boolean
    headline?: boolean
    body?: boolean
    cta?: boolean
    destinationUrl?: boolean
    status?: boolean
    metrics?: boolean
    createdAt?: boolean
    updatedAt?: boolean
  }

  export type AdInclude<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    adSet?: boolean | AdSetDefaultArgs<ExtArgs>
  }
  export type AdIncludeCreateManyAndReturn<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    adSet?: boolean | AdSetDefaultArgs<ExtArgs>
  }

  export type $AdPayload<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    name: "Ad"
    objects: {
      adSet: Prisma.$AdSetPayload<ExtArgs>
    }
    scalars: $Extensions.GetPayloadResult<{
      id: string
      adSetId: string
      platformAdId: string | null
      creativeId: string | null
      headline: string | null
      body: string | null
      cta: string | null
      destinationUrl: string | null
      status: string
      metrics: Prisma.JsonValue | null
      createdAt: Date
      updatedAt: Date
    }, ExtArgs["result"]["ad"]>
    composites: {}
  }

  type AdGetPayload<S extends boolean | null | undefined | AdDefaultArgs> = $Result.GetResult<Prisma.$AdPayload, S>

  type AdCountArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = 
    Omit<AdFindManyArgs, 'select' | 'include' | 'distinct'> & {
      select?: AdCountAggregateInputType | true
    }

  export interface AdDelegate<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> {
    [K: symbol]: { types: Prisma.TypeMap<ExtArgs>['model']['Ad'], meta: { name: 'Ad' } }
    /**
     * Find zero or one Ad that matches the filter.
     * @param {AdFindUniqueArgs} args - Arguments to find a Ad
     * @example
     * // Get one Ad
     * const ad = await prisma.ad.findUnique({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findUnique<T extends AdFindUniqueArgs>(args: SelectSubset<T, AdFindUniqueArgs<ExtArgs>>): Prisma__AdClient<$Result.GetResult<Prisma.$AdPayload<ExtArgs>, T, "findUnique"> | null, null, ExtArgs>

    /**
     * Find one Ad that matches the filter or throw an error with `error.code='P2025'` 
     * if no matches were found.
     * @param {AdFindUniqueOrThrowArgs} args - Arguments to find a Ad
     * @example
     * // Get one Ad
     * const ad = await prisma.ad.findUniqueOrThrow({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findUniqueOrThrow<T extends AdFindUniqueOrThrowArgs>(args: SelectSubset<T, AdFindUniqueOrThrowArgs<ExtArgs>>): Prisma__AdClient<$Result.GetResult<Prisma.$AdPayload<ExtArgs>, T, "findUniqueOrThrow">, never, ExtArgs>

    /**
     * Find the first Ad that matches the filter.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {AdFindFirstArgs} args - Arguments to find a Ad
     * @example
     * // Get one Ad
     * const ad = await prisma.ad.findFirst({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findFirst<T extends AdFindFirstArgs>(args?: SelectSubset<T, AdFindFirstArgs<ExtArgs>>): Prisma__AdClient<$Result.GetResult<Prisma.$AdPayload<ExtArgs>, T, "findFirst"> | null, null, ExtArgs>

    /**
     * Find the first Ad that matches the filter or
     * throw `PrismaKnownClientError` with `P2025` code if no matches were found.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {AdFindFirstOrThrowArgs} args - Arguments to find a Ad
     * @example
     * // Get one Ad
     * const ad = await prisma.ad.findFirstOrThrow({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findFirstOrThrow<T extends AdFindFirstOrThrowArgs>(args?: SelectSubset<T, AdFindFirstOrThrowArgs<ExtArgs>>): Prisma__AdClient<$Result.GetResult<Prisma.$AdPayload<ExtArgs>, T, "findFirstOrThrow">, never, ExtArgs>

    /**
     * Find zero or more Ads that matches the filter.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {AdFindManyArgs} args - Arguments to filter and select certain fields only.
     * @example
     * // Get all Ads
     * const ads = await prisma.ad.findMany()
     * 
     * // Get first 10 Ads
     * const ads = await prisma.ad.findMany({ take: 10 })
     * 
     * // Only select the `id`
     * const adWithIdOnly = await prisma.ad.findMany({ select: { id: true } })
     * 
     */
    findMany<T extends AdFindManyArgs>(args?: SelectSubset<T, AdFindManyArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$AdPayload<ExtArgs>, T, "findMany">>

    /**
     * Create a Ad.
     * @param {AdCreateArgs} args - Arguments to create a Ad.
     * @example
     * // Create one Ad
     * const Ad = await prisma.ad.create({
     *   data: {
     *     // ... data to create a Ad
     *   }
     * })
     * 
     */
    create<T extends AdCreateArgs>(args: SelectSubset<T, AdCreateArgs<ExtArgs>>): Prisma__AdClient<$Result.GetResult<Prisma.$AdPayload<ExtArgs>, T, "create">, never, ExtArgs>

    /**
     * Create many Ads.
     * @param {AdCreateManyArgs} args - Arguments to create many Ads.
     * @example
     * // Create many Ads
     * const ad = await prisma.ad.createMany({
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     *     
     */
    createMany<T extends AdCreateManyArgs>(args?: SelectSubset<T, AdCreateManyArgs<ExtArgs>>): Prisma.PrismaPromise<BatchPayload>

    /**
     * Create many Ads and returns the data saved in the database.
     * @param {AdCreateManyAndReturnArgs} args - Arguments to create many Ads.
     * @example
     * // Create many Ads
     * const ad = await prisma.ad.createManyAndReturn({
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * 
     * // Create many Ads and only return the `id`
     * const adWithIdOnly = await prisma.ad.createManyAndReturn({ 
     *   select: { id: true },
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * 
     */
    createManyAndReturn<T extends AdCreateManyAndReturnArgs>(args?: SelectSubset<T, AdCreateManyAndReturnArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$AdPayload<ExtArgs>, T, "createManyAndReturn">>

    /**
     * Delete a Ad.
     * @param {AdDeleteArgs} args - Arguments to delete one Ad.
     * @example
     * // Delete one Ad
     * const Ad = await prisma.ad.delete({
     *   where: {
     *     // ... filter to delete one Ad
     *   }
     * })
     * 
     */
    delete<T extends AdDeleteArgs>(args: SelectSubset<T, AdDeleteArgs<ExtArgs>>): Prisma__AdClient<$Result.GetResult<Prisma.$AdPayload<ExtArgs>, T, "delete">, never, ExtArgs>

    /**
     * Update one Ad.
     * @param {AdUpdateArgs} args - Arguments to update one Ad.
     * @example
     * // Update one Ad
     * const ad = await prisma.ad.update({
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: {
     *     // ... provide data here
     *   }
     * })
     * 
     */
    update<T extends AdUpdateArgs>(args: SelectSubset<T, AdUpdateArgs<ExtArgs>>): Prisma__AdClient<$Result.GetResult<Prisma.$AdPayload<ExtArgs>, T, "update">, never, ExtArgs>

    /**
     * Delete zero or more Ads.
     * @param {AdDeleteManyArgs} args - Arguments to filter Ads to delete.
     * @example
     * // Delete a few Ads
     * const { count } = await prisma.ad.deleteMany({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     * 
     */
    deleteMany<T extends AdDeleteManyArgs>(args?: SelectSubset<T, AdDeleteManyArgs<ExtArgs>>): Prisma.PrismaPromise<BatchPayload>

    /**
     * Update zero or more Ads.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {AdUpdateManyArgs} args - Arguments to update one or more rows.
     * @example
     * // Update many Ads
     * const ad = await prisma.ad.updateMany({
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: {
     *     // ... provide data here
     *   }
     * })
     * 
     */
    updateMany<T extends AdUpdateManyArgs>(args: SelectSubset<T, AdUpdateManyArgs<ExtArgs>>): Prisma.PrismaPromise<BatchPayload>

    /**
     * Create or update one Ad.
     * @param {AdUpsertArgs} args - Arguments to update or create a Ad.
     * @example
     * // Update or create a Ad
     * const ad = await prisma.ad.upsert({
     *   create: {
     *     // ... data to create a Ad
     *   },
     *   update: {
     *     // ... in case it already exists, update
     *   },
     *   where: {
     *     // ... the filter for the Ad we want to update
     *   }
     * })
     */
    upsert<T extends AdUpsertArgs>(args: SelectSubset<T, AdUpsertArgs<ExtArgs>>): Prisma__AdClient<$Result.GetResult<Prisma.$AdPayload<ExtArgs>, T, "upsert">, never, ExtArgs>


    /**
     * Count the number of Ads.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {AdCountArgs} args - Arguments to filter Ads to count.
     * @example
     * // Count the number of Ads
     * const count = await prisma.ad.count({
     *   where: {
     *     // ... the filter for the Ads we want to count
     *   }
     * })
    **/
    count<T extends AdCountArgs>(
      args?: Subset<T, AdCountArgs>,
    ): Prisma.PrismaPromise<
      T extends $Utils.Record<'select', any>
        ? T['select'] extends true
          ? number
          : GetScalarType<T['select'], AdCountAggregateOutputType>
        : number
    >

    /**
     * Allows you to perform aggregations operations on a Ad.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {AdAggregateArgs} args - Select which aggregations you would like to apply and on what fields.
     * @example
     * // Ordered by age ascending
     * // Where email contains prisma.io
     * // Limited to the 10 users
     * const aggregations = await prisma.user.aggregate({
     *   _avg: {
     *     age: true,
     *   },
     *   where: {
     *     email: {
     *       contains: "prisma.io",
     *     },
     *   },
     *   orderBy: {
     *     age: "asc",
     *   },
     *   take: 10,
     * })
    **/
    aggregate<T extends AdAggregateArgs>(args: Subset<T, AdAggregateArgs>): Prisma.PrismaPromise<GetAdAggregateType<T>>

    /**
     * Group by Ad.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {AdGroupByArgs} args - Group by arguments.
     * @example
     * // Group by city, order by createdAt, get count
     * const result = await prisma.user.groupBy({
     *   by: ['city', 'createdAt'],
     *   orderBy: {
     *     createdAt: true
     *   },
     *   _count: {
     *     _all: true
     *   },
     * })
     * 
    **/
    groupBy<
      T extends AdGroupByArgs,
      HasSelectOrTake extends Or<
        Extends<'skip', Keys<T>>,
        Extends<'take', Keys<T>>
      >,
      OrderByArg extends True extends HasSelectOrTake
        ? { orderBy: AdGroupByArgs['orderBy'] }
        : { orderBy?: AdGroupByArgs['orderBy'] },
      OrderFields extends ExcludeUnderscoreKeys<Keys<MaybeTupleToUnion<T['orderBy']>>>,
      ByFields extends MaybeTupleToUnion<T['by']>,
      ByValid extends Has<ByFields, OrderFields>,
      HavingFields extends GetHavingFields<T['having']>,
      HavingValid extends Has<ByFields, HavingFields>,
      ByEmpty extends T['by'] extends never[] ? True : False,
      InputErrors extends ByEmpty extends True
      ? `Error: "by" must not be empty.`
      : HavingValid extends False
      ? {
          [P in HavingFields]: P extends ByFields
            ? never
            : P extends string
            ? `Error: Field "${P}" used in "having" needs to be provided in "by".`
            : [
                Error,
                'Field ',
                P,
                ` in "having" needs to be provided in "by"`,
              ]
        }[HavingFields]
      : 'take' extends Keys<T>
      ? 'orderBy' extends Keys<T>
        ? ByValid extends True
          ? {}
          : {
              [P in OrderFields]: P extends ByFields
                ? never
                : `Error: Field "${P}" in "orderBy" needs to be provided in "by"`
            }[OrderFields]
        : 'Error: If you provide "take", you also need to provide "orderBy"'
      : 'skip' extends Keys<T>
      ? 'orderBy' extends Keys<T>
        ? ByValid extends True
          ? {}
          : {
              [P in OrderFields]: P extends ByFields
                ? never
                : `Error: Field "${P}" in "orderBy" needs to be provided in "by"`
            }[OrderFields]
        : 'Error: If you provide "skip", you also need to provide "orderBy"'
      : ByValid extends True
      ? {}
      : {
          [P in OrderFields]: P extends ByFields
            ? never
            : `Error: Field "${P}" in "orderBy" needs to be provided in "by"`
        }[OrderFields]
    >(args: SubsetIntersection<T, AdGroupByArgs, OrderByArg> & InputErrors): {} extends InputErrors ? GetAdGroupByPayload<T> : Prisma.PrismaPromise<InputErrors>
  /**
   * Fields of the Ad model
   */
  readonly fields: AdFieldRefs;
  }

  /**
   * The delegate class that acts as a "Promise-like" for Ad.
   * Why is this prefixed with `Prisma__`?
   * Because we want to prevent naming conflicts as mentioned in
   * https://github.com/prisma/prisma-client-js/issues/707
   */
  export interface Prisma__AdClient<T, Null = never, ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> extends Prisma.PrismaPromise<T> {
    readonly [Symbol.toStringTag]: "PrismaPromise"
    adSet<T extends AdSetDefaultArgs<ExtArgs> = {}>(args?: Subset<T, AdSetDefaultArgs<ExtArgs>>): Prisma__AdSetClient<$Result.GetResult<Prisma.$AdSetPayload<ExtArgs>, T, "findUniqueOrThrow"> | Null, Null, ExtArgs>
    /**
     * Attaches callbacks for the resolution and/or rejection of the Promise.
     * @param onfulfilled The callback to execute when the Promise is resolved.
     * @param onrejected The callback to execute when the Promise is rejected.
     * @returns A Promise for the completion of which ever callback is executed.
     */
    then<TResult1 = T, TResult2 = never>(onfulfilled?: ((value: T) => TResult1 | PromiseLike<TResult1>) | undefined | null, onrejected?: ((reason: any) => TResult2 | PromiseLike<TResult2>) | undefined | null): $Utils.JsPromise<TResult1 | TResult2>
    /**
     * Attaches a callback for only the rejection of the Promise.
     * @param onrejected The callback to execute when the Promise is rejected.
     * @returns A Promise for the completion of the callback.
     */
    catch<TResult = never>(onrejected?: ((reason: any) => TResult | PromiseLike<TResult>) | undefined | null): $Utils.JsPromise<T | TResult>
    /**
     * Attaches a callback that is invoked when the Promise is settled (fulfilled or rejected). The
     * resolved value cannot be modified from the callback.
     * @param onfinally The callback to execute when the Promise is settled (fulfilled or rejected).
     * @returns A Promise for the completion of the callback.
     */
    finally(onfinally?: (() => void) | undefined | null): $Utils.JsPromise<T>
  }




  /**
   * Fields of the Ad model
   */ 
  interface AdFieldRefs {
    readonly id: FieldRef<"Ad", 'String'>
    readonly adSetId: FieldRef<"Ad", 'String'>
    readonly platformAdId: FieldRef<"Ad", 'String'>
    readonly creativeId: FieldRef<"Ad", 'String'>
    readonly headline: FieldRef<"Ad", 'String'>
    readonly body: FieldRef<"Ad", 'String'>
    readonly cta: FieldRef<"Ad", 'String'>
    readonly destinationUrl: FieldRef<"Ad", 'String'>
    readonly status: FieldRef<"Ad", 'String'>
    readonly metrics: FieldRef<"Ad", 'Json'>
    readonly createdAt: FieldRef<"Ad", 'DateTime'>
    readonly updatedAt: FieldRef<"Ad", 'DateTime'>
  }
    

  // Custom InputTypes
  /**
   * Ad findUnique
   */
  export type AdFindUniqueArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Ad
     */
    select?: AdSelect<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: AdInclude<ExtArgs> | null
    /**
     * Filter, which Ad to fetch.
     */
    where: AdWhereUniqueInput
  }

  /**
   * Ad findUniqueOrThrow
   */
  export type AdFindUniqueOrThrowArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Ad
     */
    select?: AdSelect<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: AdInclude<ExtArgs> | null
    /**
     * Filter, which Ad to fetch.
     */
    where: AdWhereUniqueInput
  }

  /**
   * Ad findFirst
   */
  export type AdFindFirstArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Ad
     */
    select?: AdSelect<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: AdInclude<ExtArgs> | null
    /**
     * Filter, which Ad to fetch.
     */
    where?: AdWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of Ads to fetch.
     */
    orderBy?: AdOrderByWithRelationInput | AdOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the position for searching for Ads.
     */
    cursor?: AdWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` Ads from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` Ads.
     */
    skip?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/distinct Distinct Docs}
     * 
     * Filter by unique combinations of Ads.
     */
    distinct?: AdScalarFieldEnum | AdScalarFieldEnum[]
  }

  /**
   * Ad findFirstOrThrow
   */
  export type AdFindFirstOrThrowArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Ad
     */
    select?: AdSelect<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: AdInclude<ExtArgs> | null
    /**
     * Filter, which Ad to fetch.
     */
    where?: AdWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of Ads to fetch.
     */
    orderBy?: AdOrderByWithRelationInput | AdOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the position for searching for Ads.
     */
    cursor?: AdWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` Ads from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` Ads.
     */
    skip?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/distinct Distinct Docs}
     * 
     * Filter by unique combinations of Ads.
     */
    distinct?: AdScalarFieldEnum | AdScalarFieldEnum[]
  }

  /**
   * Ad findMany
   */
  export type AdFindManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Ad
     */
    select?: AdSelect<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: AdInclude<ExtArgs> | null
    /**
     * Filter, which Ads to fetch.
     */
    where?: AdWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of Ads to fetch.
     */
    orderBy?: AdOrderByWithRelationInput | AdOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the position for listing Ads.
     */
    cursor?: AdWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` Ads from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` Ads.
     */
    skip?: number
    distinct?: AdScalarFieldEnum | AdScalarFieldEnum[]
  }

  /**
   * Ad create
   */
  export type AdCreateArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Ad
     */
    select?: AdSelect<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: AdInclude<ExtArgs> | null
    /**
     * The data needed to create a Ad.
     */
    data: XOR<AdCreateInput, AdUncheckedCreateInput>
  }

  /**
   * Ad createMany
   */
  export type AdCreateManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * The data used to create many Ads.
     */
    data: AdCreateManyInput | AdCreateManyInput[]
    skipDuplicates?: boolean
  }

  /**
   * Ad createManyAndReturn
   */
  export type AdCreateManyAndReturnArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Ad
     */
    select?: AdSelectCreateManyAndReturn<ExtArgs> | null
    /**
     * The data used to create many Ads.
     */
    data: AdCreateManyInput | AdCreateManyInput[]
    skipDuplicates?: boolean
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: AdIncludeCreateManyAndReturn<ExtArgs> | null
  }

  /**
   * Ad update
   */
  export type AdUpdateArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Ad
     */
    select?: AdSelect<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: AdInclude<ExtArgs> | null
    /**
     * The data needed to update a Ad.
     */
    data: XOR<AdUpdateInput, AdUncheckedUpdateInput>
    /**
     * Choose, which Ad to update.
     */
    where: AdWhereUniqueInput
  }

  /**
   * Ad updateMany
   */
  export type AdUpdateManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * The data used to update Ads.
     */
    data: XOR<AdUpdateManyMutationInput, AdUncheckedUpdateManyInput>
    /**
     * Filter which Ads to update
     */
    where?: AdWhereInput
  }

  /**
   * Ad upsert
   */
  export type AdUpsertArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Ad
     */
    select?: AdSelect<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: AdInclude<ExtArgs> | null
    /**
     * The filter to search for the Ad to update in case it exists.
     */
    where: AdWhereUniqueInput
    /**
     * In case the Ad found by the `where` argument doesn't exist, create a new Ad with this data.
     */
    create: XOR<AdCreateInput, AdUncheckedCreateInput>
    /**
     * In case the Ad was found with the provided `where` argument, update it with this data.
     */
    update: XOR<AdUpdateInput, AdUncheckedUpdateInput>
  }

  /**
   * Ad delete
   */
  export type AdDeleteArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Ad
     */
    select?: AdSelect<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: AdInclude<ExtArgs> | null
    /**
     * Filter which Ad to delete.
     */
    where: AdWhereUniqueInput
  }

  /**
   * Ad deleteMany
   */
  export type AdDeleteManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Filter which Ads to delete
     */
    where?: AdWhereInput
  }

  /**
   * Ad without action
   */
  export type AdDefaultArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Ad
     */
    select?: AdSelect<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: AdInclude<ExtArgs> | null
  }


  /**
   * Enums
   */

  export const TransactionIsolationLevel: {
    ReadUncommitted: 'ReadUncommitted',
    ReadCommitted: 'ReadCommitted',
    RepeatableRead: 'RepeatableRead',
    Serializable: 'Serializable'
  };

  export type TransactionIsolationLevel = (typeof TransactionIsolationLevel)[keyof typeof TransactionIsolationLevel]


  export const PlatformConnectionScalarFieldEnum: {
    id: 'id',
    clientId: 'clientId',
    agencyId: 'agencyId',
    platform: 'platform',
    accountName: 'accountName',
    accountHandle: 'accountHandle',
    platformUserId: 'platformUserId',
    accessToken: 'accessToken',
    refreshToken: 'refreshToken',
    tokenExpiresAt: 'tokenExpiresAt',
    scopes: 'scopes',
    isActive: 'isActive',
    metadata: 'metadata',
    createdAt: 'createdAt',
    updatedAt: 'updatedAt'
  };

  export type PlatformConnectionScalarFieldEnum = (typeof PlatformConnectionScalarFieldEnum)[keyof typeof PlatformConnectionScalarFieldEnum]


  export const PublishJobScalarFieldEnum: {
    id: 'id',
    clientId: 'clientId',
    connectionId: 'connectionId',
    contentItemId: 'contentItemId',
    platform: 'platform',
    status: 'status',
    scheduledFor: 'scheduledFor',
    publishedAt: 'publishedAt',
    platformPostId: 'platformPostId',
    platformPostUrl: 'platformPostUrl',
    error: 'error',
    retryCount: 'retryCount',
    createdAt: 'createdAt',
    updatedAt: 'updatedAt'
  };

  export type PublishJobScalarFieldEnum = (typeof PublishJobScalarFieldEnum)[keyof typeof PublishJobScalarFieldEnum]


  export const TrendReportScalarFieldEnum: {
    id: 'id',
    clientId: 'clientId',
    agencyId: 'agencyId',
    platform: 'platform',
    industry: 'industry',
    reportType: 'reportType',
    data: 'data',
    aiAnalysis: 'aiAnalysis',
    fetchedAt: 'fetchedAt',
    expiresAt: 'expiresAt'
  };

  export type TrendReportScalarFieldEnum = (typeof TrendReportScalarFieldEnum)[keyof typeof TrendReportScalarFieldEnum]


  export const AdCampaignScalarFieldEnum: {
    id: 'id',
    clientId: 'clientId',
    connectionId: 'connectionId',
    platform: 'platform',
    platformCampaignId: 'platformCampaignId',
    name: 'name',
    objective: 'objective',
    status: 'status',
    budget: 'budget',
    targeting: 'targeting',
    schedule: 'schedule',
    platformData: 'platformData',
    createdAt: 'createdAt',
    updatedAt: 'updatedAt'
  };

  export type AdCampaignScalarFieldEnum = (typeof AdCampaignScalarFieldEnum)[keyof typeof AdCampaignScalarFieldEnum]


  export const AdSetScalarFieldEnum: {
    id: 'id',
    campaignId: 'campaignId',
    name: 'name',
    platformAdSetId: 'platformAdSetId',
    budget: 'budget',
    targeting: 'targeting',
    status: 'status',
    createdAt: 'createdAt',
    updatedAt: 'updatedAt'
  };

  export type AdSetScalarFieldEnum = (typeof AdSetScalarFieldEnum)[keyof typeof AdSetScalarFieldEnum]


  export const AdScalarFieldEnum: {
    id: 'id',
    adSetId: 'adSetId',
    platformAdId: 'platformAdId',
    creativeId: 'creativeId',
    headline: 'headline',
    body: 'body',
    cta: 'cta',
    destinationUrl: 'destinationUrl',
    status: 'status',
    metrics: 'metrics',
    createdAt: 'createdAt',
    updatedAt: 'updatedAt'
  };

  export type AdScalarFieldEnum = (typeof AdScalarFieldEnum)[keyof typeof AdScalarFieldEnum]


  export const SortOrder: {
    asc: 'asc',
    desc: 'desc'
  };

  export type SortOrder = (typeof SortOrder)[keyof typeof SortOrder]


  export const NullableJsonNullValueInput: {
    DbNull: typeof DbNull,
    JsonNull: typeof JsonNull
  };

  export type NullableJsonNullValueInput = (typeof NullableJsonNullValueInput)[keyof typeof NullableJsonNullValueInput]


  export const JsonNullValueInput: {
    JsonNull: typeof JsonNull
  };

  export type JsonNullValueInput = (typeof JsonNullValueInput)[keyof typeof JsonNullValueInput]


  export const QueryMode: {
    default: 'default',
    insensitive: 'insensitive'
  };

  export type QueryMode = (typeof QueryMode)[keyof typeof QueryMode]


  export const JsonNullValueFilter: {
    DbNull: typeof DbNull,
    JsonNull: typeof JsonNull,
    AnyNull: typeof AnyNull
  };

  export type JsonNullValueFilter = (typeof JsonNullValueFilter)[keyof typeof JsonNullValueFilter]


  export const NullsOrder: {
    first: 'first',
    last: 'last'
  };

  export type NullsOrder = (typeof NullsOrder)[keyof typeof NullsOrder]


  /**
   * Field references 
   */


  /**
   * Reference to a field of type 'String'
   */
  export type StringFieldRefInput<$PrismaModel> = FieldRefInputType<$PrismaModel, 'String'>
    


  /**
   * Reference to a field of type 'String[]'
   */
  export type ListStringFieldRefInput<$PrismaModel> = FieldRefInputType<$PrismaModel, 'String[]'>
    


  /**
   * Reference to a field of type 'DateTime'
   */
  export type DateTimeFieldRefInput<$PrismaModel> = FieldRefInputType<$PrismaModel, 'DateTime'>
    


  /**
   * Reference to a field of type 'DateTime[]'
   */
  export type ListDateTimeFieldRefInput<$PrismaModel> = FieldRefInputType<$PrismaModel, 'DateTime[]'>
    


  /**
   * Reference to a field of type 'Boolean'
   */
  export type BooleanFieldRefInput<$PrismaModel> = FieldRefInputType<$PrismaModel, 'Boolean'>
    


  /**
   * Reference to a field of type 'Json'
   */
  export type JsonFieldRefInput<$PrismaModel> = FieldRefInputType<$PrismaModel, 'Json'>
    


  /**
   * Reference to a field of type 'Int'
   */
  export type IntFieldRefInput<$PrismaModel> = FieldRefInputType<$PrismaModel, 'Int'>
    


  /**
   * Reference to a field of type 'Int[]'
   */
  export type ListIntFieldRefInput<$PrismaModel> = FieldRefInputType<$PrismaModel, 'Int[]'>
    


  /**
   * Reference to a field of type 'Float'
   */
  export type FloatFieldRefInput<$PrismaModel> = FieldRefInputType<$PrismaModel, 'Float'>
    


  /**
   * Reference to a field of type 'Float[]'
   */
  export type ListFloatFieldRefInput<$PrismaModel> = FieldRefInputType<$PrismaModel, 'Float[]'>
    
  /**
   * Deep Input Types
   */


  export type PlatformConnectionWhereInput = {
    AND?: PlatformConnectionWhereInput | PlatformConnectionWhereInput[]
    OR?: PlatformConnectionWhereInput[]
    NOT?: PlatformConnectionWhereInput | PlatformConnectionWhereInput[]
    id?: StringFilter<"PlatformConnection"> | string
    clientId?: StringFilter<"PlatformConnection"> | string
    agencyId?: StringFilter<"PlatformConnection"> | string
    platform?: StringFilter<"PlatformConnection"> | string
    accountName?: StringFilter<"PlatformConnection"> | string
    accountHandle?: StringFilter<"PlatformConnection"> | string
    platformUserId?: StringFilter<"PlatformConnection"> | string
    accessToken?: StringFilter<"PlatformConnection"> | string
    refreshToken?: StringNullableFilter<"PlatformConnection"> | string | null
    tokenExpiresAt?: DateTimeNullableFilter<"PlatformConnection"> | Date | string | null
    scopes?: StringNullableListFilter<"PlatformConnection">
    isActive?: BoolFilter<"PlatformConnection"> | boolean
    metadata?: JsonNullableFilter<"PlatformConnection">
    createdAt?: DateTimeFilter<"PlatformConnection"> | Date | string
    updatedAt?: DateTimeFilter<"PlatformConnection"> | Date | string
    publishJobs?: PublishJobListRelationFilter
    adCampaigns?: AdCampaignListRelationFilter
  }

  export type PlatformConnectionOrderByWithRelationInput = {
    id?: SortOrder
    clientId?: SortOrder
    agencyId?: SortOrder
    platform?: SortOrder
    accountName?: SortOrder
    accountHandle?: SortOrder
    platformUserId?: SortOrder
    accessToken?: SortOrder
    refreshToken?: SortOrderInput | SortOrder
    tokenExpiresAt?: SortOrderInput | SortOrder
    scopes?: SortOrder
    isActive?: SortOrder
    metadata?: SortOrderInput | SortOrder
    createdAt?: SortOrder
    updatedAt?: SortOrder
    publishJobs?: PublishJobOrderByRelationAggregateInput
    adCampaigns?: AdCampaignOrderByRelationAggregateInput
  }

  export type PlatformConnectionWhereUniqueInput = Prisma.AtLeast<{
    id?: string
    clientId_platform_platformUserId?: PlatformConnectionClientIdPlatformPlatformUserIdCompoundUniqueInput
    AND?: PlatformConnectionWhereInput | PlatformConnectionWhereInput[]
    OR?: PlatformConnectionWhereInput[]
    NOT?: PlatformConnectionWhereInput | PlatformConnectionWhereInput[]
    clientId?: StringFilter<"PlatformConnection"> | string
    agencyId?: StringFilter<"PlatformConnection"> | string
    platform?: StringFilter<"PlatformConnection"> | string
    accountName?: StringFilter<"PlatformConnection"> | string
    accountHandle?: StringFilter<"PlatformConnection"> | string
    platformUserId?: StringFilter<"PlatformConnection"> | string
    accessToken?: StringFilter<"PlatformConnection"> | string
    refreshToken?: StringNullableFilter<"PlatformConnection"> | string | null
    tokenExpiresAt?: DateTimeNullableFilter<"PlatformConnection"> | Date | string | null
    scopes?: StringNullableListFilter<"PlatformConnection">
    isActive?: BoolFilter<"PlatformConnection"> | boolean
    metadata?: JsonNullableFilter<"PlatformConnection">
    createdAt?: DateTimeFilter<"PlatformConnection"> | Date | string
    updatedAt?: DateTimeFilter<"PlatformConnection"> | Date | string
    publishJobs?: PublishJobListRelationFilter
    adCampaigns?: AdCampaignListRelationFilter
  }, "id" | "clientId_platform_platformUserId">

  export type PlatformConnectionOrderByWithAggregationInput = {
    id?: SortOrder
    clientId?: SortOrder
    agencyId?: SortOrder
    platform?: SortOrder
    accountName?: SortOrder
    accountHandle?: SortOrder
    platformUserId?: SortOrder
    accessToken?: SortOrder
    refreshToken?: SortOrderInput | SortOrder
    tokenExpiresAt?: SortOrderInput | SortOrder
    scopes?: SortOrder
    isActive?: SortOrder
    metadata?: SortOrderInput | SortOrder
    createdAt?: SortOrder
    updatedAt?: SortOrder
    _count?: PlatformConnectionCountOrderByAggregateInput
    _max?: PlatformConnectionMaxOrderByAggregateInput
    _min?: PlatformConnectionMinOrderByAggregateInput
  }

  export type PlatformConnectionScalarWhereWithAggregatesInput = {
    AND?: PlatformConnectionScalarWhereWithAggregatesInput | PlatformConnectionScalarWhereWithAggregatesInput[]
    OR?: PlatformConnectionScalarWhereWithAggregatesInput[]
    NOT?: PlatformConnectionScalarWhereWithAggregatesInput | PlatformConnectionScalarWhereWithAggregatesInput[]
    id?: StringWithAggregatesFilter<"PlatformConnection"> | string
    clientId?: StringWithAggregatesFilter<"PlatformConnection"> | string
    agencyId?: StringWithAggregatesFilter<"PlatformConnection"> | string
    platform?: StringWithAggregatesFilter<"PlatformConnection"> | string
    accountName?: StringWithAggregatesFilter<"PlatformConnection"> | string
    accountHandle?: StringWithAggregatesFilter<"PlatformConnection"> | string
    platformUserId?: StringWithAggregatesFilter<"PlatformConnection"> | string
    accessToken?: StringWithAggregatesFilter<"PlatformConnection"> | string
    refreshToken?: StringNullableWithAggregatesFilter<"PlatformConnection"> | string | null
    tokenExpiresAt?: DateTimeNullableWithAggregatesFilter<"PlatformConnection"> | Date | string | null
    scopes?: StringNullableListFilter<"PlatformConnection">
    isActive?: BoolWithAggregatesFilter<"PlatformConnection"> | boolean
    metadata?: JsonNullableWithAggregatesFilter<"PlatformConnection">
    createdAt?: DateTimeWithAggregatesFilter<"PlatformConnection"> | Date | string
    updatedAt?: DateTimeWithAggregatesFilter<"PlatformConnection"> | Date | string
  }

  export type PublishJobWhereInput = {
    AND?: PublishJobWhereInput | PublishJobWhereInput[]
    OR?: PublishJobWhereInput[]
    NOT?: PublishJobWhereInput | PublishJobWhereInput[]
    id?: StringFilter<"PublishJob"> | string
    clientId?: StringFilter<"PublishJob"> | string
    connectionId?: StringFilter<"PublishJob"> | string
    contentItemId?: StringFilter<"PublishJob"> | string
    platform?: StringFilter<"PublishJob"> | string
    status?: StringFilter<"PublishJob"> | string
    scheduledFor?: DateTimeNullableFilter<"PublishJob"> | Date | string | null
    publishedAt?: DateTimeNullableFilter<"PublishJob"> | Date | string | null
    platformPostId?: StringNullableFilter<"PublishJob"> | string | null
    platformPostUrl?: StringNullableFilter<"PublishJob"> | string | null
    error?: StringNullableFilter<"PublishJob"> | string | null
    retryCount?: IntFilter<"PublishJob"> | number
    createdAt?: DateTimeFilter<"PublishJob"> | Date | string
    updatedAt?: DateTimeFilter<"PublishJob"> | Date | string
    connection?: XOR<PlatformConnectionRelationFilter, PlatformConnectionWhereInput>
  }

  export type PublishJobOrderByWithRelationInput = {
    id?: SortOrder
    clientId?: SortOrder
    connectionId?: SortOrder
    contentItemId?: SortOrder
    platform?: SortOrder
    status?: SortOrder
    scheduledFor?: SortOrderInput | SortOrder
    publishedAt?: SortOrderInput | SortOrder
    platformPostId?: SortOrderInput | SortOrder
    platformPostUrl?: SortOrderInput | SortOrder
    error?: SortOrderInput | SortOrder
    retryCount?: SortOrder
    createdAt?: SortOrder
    updatedAt?: SortOrder
    connection?: PlatformConnectionOrderByWithRelationInput
  }

  export type PublishJobWhereUniqueInput = Prisma.AtLeast<{
    id?: string
    AND?: PublishJobWhereInput | PublishJobWhereInput[]
    OR?: PublishJobWhereInput[]
    NOT?: PublishJobWhereInput | PublishJobWhereInput[]
    clientId?: StringFilter<"PublishJob"> | string
    connectionId?: StringFilter<"PublishJob"> | string
    contentItemId?: StringFilter<"PublishJob"> | string
    platform?: StringFilter<"PublishJob"> | string
    status?: StringFilter<"PublishJob"> | string
    scheduledFor?: DateTimeNullableFilter<"PublishJob"> | Date | string | null
    publishedAt?: DateTimeNullableFilter<"PublishJob"> | Date | string | null
    platformPostId?: StringNullableFilter<"PublishJob"> | string | null
    platformPostUrl?: StringNullableFilter<"PublishJob"> | string | null
    error?: StringNullableFilter<"PublishJob"> | string | null
    retryCount?: IntFilter<"PublishJob"> | number
    createdAt?: DateTimeFilter<"PublishJob"> | Date | string
    updatedAt?: DateTimeFilter<"PublishJob"> | Date | string
    connection?: XOR<PlatformConnectionRelationFilter, PlatformConnectionWhereInput>
  }, "id">

  export type PublishJobOrderByWithAggregationInput = {
    id?: SortOrder
    clientId?: SortOrder
    connectionId?: SortOrder
    contentItemId?: SortOrder
    platform?: SortOrder
    status?: SortOrder
    scheduledFor?: SortOrderInput | SortOrder
    publishedAt?: SortOrderInput | SortOrder
    platformPostId?: SortOrderInput | SortOrder
    platformPostUrl?: SortOrderInput | SortOrder
    error?: SortOrderInput | SortOrder
    retryCount?: SortOrder
    createdAt?: SortOrder
    updatedAt?: SortOrder
    _count?: PublishJobCountOrderByAggregateInput
    _avg?: PublishJobAvgOrderByAggregateInput
    _max?: PublishJobMaxOrderByAggregateInput
    _min?: PublishJobMinOrderByAggregateInput
    _sum?: PublishJobSumOrderByAggregateInput
  }

  export type PublishJobScalarWhereWithAggregatesInput = {
    AND?: PublishJobScalarWhereWithAggregatesInput | PublishJobScalarWhereWithAggregatesInput[]
    OR?: PublishJobScalarWhereWithAggregatesInput[]
    NOT?: PublishJobScalarWhereWithAggregatesInput | PublishJobScalarWhereWithAggregatesInput[]
    id?: StringWithAggregatesFilter<"PublishJob"> | string
    clientId?: StringWithAggregatesFilter<"PublishJob"> | string
    connectionId?: StringWithAggregatesFilter<"PublishJob"> | string
    contentItemId?: StringWithAggregatesFilter<"PublishJob"> | string
    platform?: StringWithAggregatesFilter<"PublishJob"> | string
    status?: StringWithAggregatesFilter<"PublishJob"> | string
    scheduledFor?: DateTimeNullableWithAggregatesFilter<"PublishJob"> | Date | string | null
    publishedAt?: DateTimeNullableWithAggregatesFilter<"PublishJob"> | Date | string | null
    platformPostId?: StringNullableWithAggregatesFilter<"PublishJob"> | string | null
    platformPostUrl?: StringNullableWithAggregatesFilter<"PublishJob"> | string | null
    error?: StringNullableWithAggregatesFilter<"PublishJob"> | string | null
    retryCount?: IntWithAggregatesFilter<"PublishJob"> | number
    createdAt?: DateTimeWithAggregatesFilter<"PublishJob"> | Date | string
    updatedAt?: DateTimeWithAggregatesFilter<"PublishJob"> | Date | string
  }

  export type TrendReportWhereInput = {
    AND?: TrendReportWhereInput | TrendReportWhereInput[]
    OR?: TrendReportWhereInput[]
    NOT?: TrendReportWhereInput | TrendReportWhereInput[]
    id?: StringFilter<"TrendReport"> | string
    clientId?: StringNullableFilter<"TrendReport"> | string | null
    agencyId?: StringFilter<"TrendReport"> | string
    platform?: StringFilter<"TrendReport"> | string
    industry?: StringNullableFilter<"TrendReport"> | string | null
    reportType?: StringFilter<"TrendReport"> | string
    data?: JsonFilter<"TrendReport">
    aiAnalysis?: StringNullableFilter<"TrendReport"> | string | null
    fetchedAt?: DateTimeFilter<"TrendReport"> | Date | string
    expiresAt?: DateTimeFilter<"TrendReport"> | Date | string
  }

  export type TrendReportOrderByWithRelationInput = {
    id?: SortOrder
    clientId?: SortOrderInput | SortOrder
    agencyId?: SortOrder
    platform?: SortOrder
    industry?: SortOrderInput | SortOrder
    reportType?: SortOrder
    data?: SortOrder
    aiAnalysis?: SortOrderInput | SortOrder
    fetchedAt?: SortOrder
    expiresAt?: SortOrder
  }

  export type TrendReportWhereUniqueInput = Prisma.AtLeast<{
    id?: string
    AND?: TrendReportWhereInput | TrendReportWhereInput[]
    OR?: TrendReportWhereInput[]
    NOT?: TrendReportWhereInput | TrendReportWhereInput[]
    clientId?: StringNullableFilter<"TrendReport"> | string | null
    agencyId?: StringFilter<"TrendReport"> | string
    platform?: StringFilter<"TrendReport"> | string
    industry?: StringNullableFilter<"TrendReport"> | string | null
    reportType?: StringFilter<"TrendReport"> | string
    data?: JsonFilter<"TrendReport">
    aiAnalysis?: StringNullableFilter<"TrendReport"> | string | null
    fetchedAt?: DateTimeFilter<"TrendReport"> | Date | string
    expiresAt?: DateTimeFilter<"TrendReport"> | Date | string
  }, "id">

  export type TrendReportOrderByWithAggregationInput = {
    id?: SortOrder
    clientId?: SortOrderInput | SortOrder
    agencyId?: SortOrder
    platform?: SortOrder
    industry?: SortOrderInput | SortOrder
    reportType?: SortOrder
    data?: SortOrder
    aiAnalysis?: SortOrderInput | SortOrder
    fetchedAt?: SortOrder
    expiresAt?: SortOrder
    _count?: TrendReportCountOrderByAggregateInput
    _max?: TrendReportMaxOrderByAggregateInput
    _min?: TrendReportMinOrderByAggregateInput
  }

  export type TrendReportScalarWhereWithAggregatesInput = {
    AND?: TrendReportScalarWhereWithAggregatesInput | TrendReportScalarWhereWithAggregatesInput[]
    OR?: TrendReportScalarWhereWithAggregatesInput[]
    NOT?: TrendReportScalarWhereWithAggregatesInput | TrendReportScalarWhereWithAggregatesInput[]
    id?: StringWithAggregatesFilter<"TrendReport"> | string
    clientId?: StringNullableWithAggregatesFilter<"TrendReport"> | string | null
    agencyId?: StringWithAggregatesFilter<"TrendReport"> | string
    platform?: StringWithAggregatesFilter<"TrendReport"> | string
    industry?: StringNullableWithAggregatesFilter<"TrendReport"> | string | null
    reportType?: StringWithAggregatesFilter<"TrendReport"> | string
    data?: JsonWithAggregatesFilter<"TrendReport">
    aiAnalysis?: StringNullableWithAggregatesFilter<"TrendReport"> | string | null
    fetchedAt?: DateTimeWithAggregatesFilter<"TrendReport"> | Date | string
    expiresAt?: DateTimeWithAggregatesFilter<"TrendReport"> | Date | string
  }

  export type AdCampaignWhereInput = {
    AND?: AdCampaignWhereInput | AdCampaignWhereInput[]
    OR?: AdCampaignWhereInput[]
    NOT?: AdCampaignWhereInput | AdCampaignWhereInput[]
    id?: StringFilter<"AdCampaign"> | string
    clientId?: StringFilter<"AdCampaign"> | string
    connectionId?: StringFilter<"AdCampaign"> | string
    platform?: StringFilter<"AdCampaign"> | string
    platformCampaignId?: StringNullableFilter<"AdCampaign"> | string | null
    name?: StringFilter<"AdCampaign"> | string
    objective?: StringFilter<"AdCampaign"> | string
    status?: StringFilter<"AdCampaign"> | string
    budget?: JsonFilter<"AdCampaign">
    targeting?: JsonFilter<"AdCampaign">
    schedule?: JsonNullableFilter<"AdCampaign">
    platformData?: JsonNullableFilter<"AdCampaign">
    createdAt?: DateTimeFilter<"AdCampaign"> | Date | string
    updatedAt?: DateTimeFilter<"AdCampaign"> | Date | string
    connection?: XOR<PlatformConnectionRelationFilter, PlatformConnectionWhereInput>
    adSets?: AdSetListRelationFilter
  }

  export type AdCampaignOrderByWithRelationInput = {
    id?: SortOrder
    clientId?: SortOrder
    connectionId?: SortOrder
    platform?: SortOrder
    platformCampaignId?: SortOrderInput | SortOrder
    name?: SortOrder
    objective?: SortOrder
    status?: SortOrder
    budget?: SortOrder
    targeting?: SortOrder
    schedule?: SortOrderInput | SortOrder
    platformData?: SortOrderInput | SortOrder
    createdAt?: SortOrder
    updatedAt?: SortOrder
    connection?: PlatformConnectionOrderByWithRelationInput
    adSets?: AdSetOrderByRelationAggregateInput
  }

  export type AdCampaignWhereUniqueInput = Prisma.AtLeast<{
    id?: string
    AND?: AdCampaignWhereInput | AdCampaignWhereInput[]
    OR?: AdCampaignWhereInput[]
    NOT?: AdCampaignWhereInput | AdCampaignWhereInput[]
    clientId?: StringFilter<"AdCampaign"> | string
    connectionId?: StringFilter<"AdCampaign"> | string
    platform?: StringFilter<"AdCampaign"> | string
    platformCampaignId?: StringNullableFilter<"AdCampaign"> | string | null
    name?: StringFilter<"AdCampaign"> | string
    objective?: StringFilter<"AdCampaign"> | string
    status?: StringFilter<"AdCampaign"> | string
    budget?: JsonFilter<"AdCampaign">
    targeting?: JsonFilter<"AdCampaign">
    schedule?: JsonNullableFilter<"AdCampaign">
    platformData?: JsonNullableFilter<"AdCampaign">
    createdAt?: DateTimeFilter<"AdCampaign"> | Date | string
    updatedAt?: DateTimeFilter<"AdCampaign"> | Date | string
    connection?: XOR<PlatformConnectionRelationFilter, PlatformConnectionWhereInput>
    adSets?: AdSetListRelationFilter
  }, "id">

  export type AdCampaignOrderByWithAggregationInput = {
    id?: SortOrder
    clientId?: SortOrder
    connectionId?: SortOrder
    platform?: SortOrder
    platformCampaignId?: SortOrderInput | SortOrder
    name?: SortOrder
    objective?: SortOrder
    status?: SortOrder
    budget?: SortOrder
    targeting?: SortOrder
    schedule?: SortOrderInput | SortOrder
    platformData?: SortOrderInput | SortOrder
    createdAt?: SortOrder
    updatedAt?: SortOrder
    _count?: AdCampaignCountOrderByAggregateInput
    _max?: AdCampaignMaxOrderByAggregateInput
    _min?: AdCampaignMinOrderByAggregateInput
  }

  export type AdCampaignScalarWhereWithAggregatesInput = {
    AND?: AdCampaignScalarWhereWithAggregatesInput | AdCampaignScalarWhereWithAggregatesInput[]
    OR?: AdCampaignScalarWhereWithAggregatesInput[]
    NOT?: AdCampaignScalarWhereWithAggregatesInput | AdCampaignScalarWhereWithAggregatesInput[]
    id?: StringWithAggregatesFilter<"AdCampaign"> | string
    clientId?: StringWithAggregatesFilter<"AdCampaign"> | string
    connectionId?: StringWithAggregatesFilter<"AdCampaign"> | string
    platform?: StringWithAggregatesFilter<"AdCampaign"> | string
    platformCampaignId?: StringNullableWithAggregatesFilter<"AdCampaign"> | string | null
    name?: StringWithAggregatesFilter<"AdCampaign"> | string
    objective?: StringWithAggregatesFilter<"AdCampaign"> | string
    status?: StringWithAggregatesFilter<"AdCampaign"> | string
    budget?: JsonWithAggregatesFilter<"AdCampaign">
    targeting?: JsonWithAggregatesFilter<"AdCampaign">
    schedule?: JsonNullableWithAggregatesFilter<"AdCampaign">
    platformData?: JsonNullableWithAggregatesFilter<"AdCampaign">
    createdAt?: DateTimeWithAggregatesFilter<"AdCampaign"> | Date | string
    updatedAt?: DateTimeWithAggregatesFilter<"AdCampaign"> | Date | string
  }

  export type AdSetWhereInput = {
    AND?: AdSetWhereInput | AdSetWhereInput[]
    OR?: AdSetWhereInput[]
    NOT?: AdSetWhereInput | AdSetWhereInput[]
    id?: StringFilter<"AdSet"> | string
    campaignId?: StringFilter<"AdSet"> | string
    name?: StringFilter<"AdSet"> | string
    platformAdSetId?: StringNullableFilter<"AdSet"> | string | null
    budget?: JsonNullableFilter<"AdSet">
    targeting?: JsonNullableFilter<"AdSet">
    status?: StringFilter<"AdSet"> | string
    createdAt?: DateTimeFilter<"AdSet"> | Date | string
    updatedAt?: DateTimeFilter<"AdSet"> | Date | string
    campaign?: XOR<AdCampaignRelationFilter, AdCampaignWhereInput>
    ads?: AdListRelationFilter
  }

  export type AdSetOrderByWithRelationInput = {
    id?: SortOrder
    campaignId?: SortOrder
    name?: SortOrder
    platformAdSetId?: SortOrderInput | SortOrder
    budget?: SortOrderInput | SortOrder
    targeting?: SortOrderInput | SortOrder
    status?: SortOrder
    createdAt?: SortOrder
    updatedAt?: SortOrder
    campaign?: AdCampaignOrderByWithRelationInput
    ads?: AdOrderByRelationAggregateInput
  }

  export type AdSetWhereUniqueInput = Prisma.AtLeast<{
    id?: string
    AND?: AdSetWhereInput | AdSetWhereInput[]
    OR?: AdSetWhereInput[]
    NOT?: AdSetWhereInput | AdSetWhereInput[]
    campaignId?: StringFilter<"AdSet"> | string
    name?: StringFilter<"AdSet"> | string
    platformAdSetId?: StringNullableFilter<"AdSet"> | string | null
    budget?: JsonNullableFilter<"AdSet">
    targeting?: JsonNullableFilter<"AdSet">
    status?: StringFilter<"AdSet"> | string
    createdAt?: DateTimeFilter<"AdSet"> | Date | string
    updatedAt?: DateTimeFilter<"AdSet"> | Date | string
    campaign?: XOR<AdCampaignRelationFilter, AdCampaignWhereInput>
    ads?: AdListRelationFilter
  }, "id">

  export type AdSetOrderByWithAggregationInput = {
    id?: SortOrder
    campaignId?: SortOrder
    name?: SortOrder
    platformAdSetId?: SortOrderInput | SortOrder
    budget?: SortOrderInput | SortOrder
    targeting?: SortOrderInput | SortOrder
    status?: SortOrder
    createdAt?: SortOrder
    updatedAt?: SortOrder
    _count?: AdSetCountOrderByAggregateInput
    _max?: AdSetMaxOrderByAggregateInput
    _min?: AdSetMinOrderByAggregateInput
  }

  export type AdSetScalarWhereWithAggregatesInput = {
    AND?: AdSetScalarWhereWithAggregatesInput | AdSetScalarWhereWithAggregatesInput[]
    OR?: AdSetScalarWhereWithAggregatesInput[]
    NOT?: AdSetScalarWhereWithAggregatesInput | AdSetScalarWhereWithAggregatesInput[]
    id?: StringWithAggregatesFilter<"AdSet"> | string
    campaignId?: StringWithAggregatesFilter<"AdSet"> | string
    name?: StringWithAggregatesFilter<"AdSet"> | string
    platformAdSetId?: StringNullableWithAggregatesFilter<"AdSet"> | string | null
    budget?: JsonNullableWithAggregatesFilter<"AdSet">
    targeting?: JsonNullableWithAggregatesFilter<"AdSet">
    status?: StringWithAggregatesFilter<"AdSet"> | string
    createdAt?: DateTimeWithAggregatesFilter<"AdSet"> | Date | string
    updatedAt?: DateTimeWithAggregatesFilter<"AdSet"> | Date | string
  }

  export type AdWhereInput = {
    AND?: AdWhereInput | AdWhereInput[]
    OR?: AdWhereInput[]
    NOT?: AdWhereInput | AdWhereInput[]
    id?: StringFilter<"Ad"> | string
    adSetId?: StringFilter<"Ad"> | string
    platformAdId?: StringNullableFilter<"Ad"> | string | null
    creativeId?: StringNullableFilter<"Ad"> | string | null
    headline?: StringNullableFilter<"Ad"> | string | null
    body?: StringNullableFilter<"Ad"> | string | null
    cta?: StringNullableFilter<"Ad"> | string | null
    destinationUrl?: StringNullableFilter<"Ad"> | string | null
    status?: StringFilter<"Ad"> | string
    metrics?: JsonNullableFilter<"Ad">
    createdAt?: DateTimeFilter<"Ad"> | Date | string
    updatedAt?: DateTimeFilter<"Ad"> | Date | string
    adSet?: XOR<AdSetRelationFilter, AdSetWhereInput>
  }

  export type AdOrderByWithRelationInput = {
    id?: SortOrder
    adSetId?: SortOrder
    platformAdId?: SortOrderInput | SortOrder
    creativeId?: SortOrderInput | SortOrder
    headline?: SortOrderInput | SortOrder
    body?: SortOrderInput | SortOrder
    cta?: SortOrderInput | SortOrder
    destinationUrl?: SortOrderInput | SortOrder
    status?: SortOrder
    metrics?: SortOrderInput | SortOrder
    createdAt?: SortOrder
    updatedAt?: SortOrder
    adSet?: AdSetOrderByWithRelationInput
  }

  export type AdWhereUniqueInput = Prisma.AtLeast<{
    id?: string
    AND?: AdWhereInput | AdWhereInput[]
    OR?: AdWhereInput[]
    NOT?: AdWhereInput | AdWhereInput[]
    adSetId?: StringFilter<"Ad"> | string
    platformAdId?: StringNullableFilter<"Ad"> | string | null
    creativeId?: StringNullableFilter<"Ad"> | string | null
    headline?: StringNullableFilter<"Ad"> | string | null
    body?: StringNullableFilter<"Ad"> | string | null
    cta?: StringNullableFilter<"Ad"> | string | null
    destinationUrl?: StringNullableFilter<"Ad"> | string | null
    status?: StringFilter<"Ad"> | string
    metrics?: JsonNullableFilter<"Ad">
    createdAt?: DateTimeFilter<"Ad"> | Date | string
    updatedAt?: DateTimeFilter<"Ad"> | Date | string
    adSet?: XOR<AdSetRelationFilter, AdSetWhereInput>
  }, "id">

  export type AdOrderByWithAggregationInput = {
    id?: SortOrder
    adSetId?: SortOrder
    platformAdId?: SortOrderInput | SortOrder
    creativeId?: SortOrderInput | SortOrder
    headline?: SortOrderInput | SortOrder
    body?: SortOrderInput | SortOrder
    cta?: SortOrderInput | SortOrder
    destinationUrl?: SortOrderInput | SortOrder
    status?: SortOrder
    metrics?: SortOrderInput | SortOrder
    createdAt?: SortOrder
    updatedAt?: SortOrder
    _count?: AdCountOrderByAggregateInput
    _max?: AdMaxOrderByAggregateInput
    _min?: AdMinOrderByAggregateInput
  }

  export type AdScalarWhereWithAggregatesInput = {
    AND?: AdScalarWhereWithAggregatesInput | AdScalarWhereWithAggregatesInput[]
    OR?: AdScalarWhereWithAggregatesInput[]
    NOT?: AdScalarWhereWithAggregatesInput | AdScalarWhereWithAggregatesInput[]
    id?: StringWithAggregatesFilter<"Ad"> | string
    adSetId?: StringWithAggregatesFilter<"Ad"> | string
    platformAdId?: StringNullableWithAggregatesFilter<"Ad"> | string | null
    creativeId?: StringNullableWithAggregatesFilter<"Ad"> | string | null
    headline?: StringNullableWithAggregatesFilter<"Ad"> | string | null
    body?: StringNullableWithAggregatesFilter<"Ad"> | string | null
    cta?: StringNullableWithAggregatesFilter<"Ad"> | string | null
    destinationUrl?: StringNullableWithAggregatesFilter<"Ad"> | string | null
    status?: StringWithAggregatesFilter<"Ad"> | string
    metrics?: JsonNullableWithAggregatesFilter<"Ad">
    createdAt?: DateTimeWithAggregatesFilter<"Ad"> | Date | string
    updatedAt?: DateTimeWithAggregatesFilter<"Ad"> | Date | string
  }

  export type PlatformConnectionCreateInput = {
    id?: string
    clientId: string
    agencyId: string
    platform: string
    accountName: string
    accountHandle: string
    platformUserId: string
    accessToken: string
    refreshToken?: string | null
    tokenExpiresAt?: Date | string | null
    scopes?: PlatformConnectionCreatescopesInput | string[]
    isActive?: boolean
    metadata?: NullableJsonNullValueInput | InputJsonValue
    createdAt?: Date | string
    updatedAt?: Date | string
    publishJobs?: PublishJobCreateNestedManyWithoutConnectionInput
    adCampaigns?: AdCampaignCreateNestedManyWithoutConnectionInput
  }

  export type PlatformConnectionUncheckedCreateInput = {
    id?: string
    clientId: string
    agencyId: string
    platform: string
    accountName: string
    accountHandle: string
    platformUserId: string
    accessToken: string
    refreshToken?: string | null
    tokenExpiresAt?: Date | string | null
    scopes?: PlatformConnectionCreatescopesInput | string[]
    isActive?: boolean
    metadata?: NullableJsonNullValueInput | InputJsonValue
    createdAt?: Date | string
    updatedAt?: Date | string
    publishJobs?: PublishJobUncheckedCreateNestedManyWithoutConnectionInput
    adCampaigns?: AdCampaignUncheckedCreateNestedManyWithoutConnectionInput
  }

  export type PlatformConnectionUpdateInput = {
    id?: StringFieldUpdateOperationsInput | string
    clientId?: StringFieldUpdateOperationsInput | string
    agencyId?: StringFieldUpdateOperationsInput | string
    platform?: StringFieldUpdateOperationsInput | string
    accountName?: StringFieldUpdateOperationsInput | string
    accountHandle?: StringFieldUpdateOperationsInput | string
    platformUserId?: StringFieldUpdateOperationsInput | string
    accessToken?: StringFieldUpdateOperationsInput | string
    refreshToken?: NullableStringFieldUpdateOperationsInput | string | null
    tokenExpiresAt?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
    scopes?: PlatformConnectionUpdatescopesInput | string[]
    isActive?: BoolFieldUpdateOperationsInput | boolean
    metadata?: NullableJsonNullValueInput | InputJsonValue
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
    publishJobs?: PublishJobUpdateManyWithoutConnectionNestedInput
    adCampaigns?: AdCampaignUpdateManyWithoutConnectionNestedInput
  }

  export type PlatformConnectionUncheckedUpdateInput = {
    id?: StringFieldUpdateOperationsInput | string
    clientId?: StringFieldUpdateOperationsInput | string
    agencyId?: StringFieldUpdateOperationsInput | string
    platform?: StringFieldUpdateOperationsInput | string
    accountName?: StringFieldUpdateOperationsInput | string
    accountHandle?: StringFieldUpdateOperationsInput | string
    platformUserId?: StringFieldUpdateOperationsInput | string
    accessToken?: StringFieldUpdateOperationsInput | string
    refreshToken?: NullableStringFieldUpdateOperationsInput | string | null
    tokenExpiresAt?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
    scopes?: PlatformConnectionUpdatescopesInput | string[]
    isActive?: BoolFieldUpdateOperationsInput | boolean
    metadata?: NullableJsonNullValueInput | InputJsonValue
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
    publishJobs?: PublishJobUncheckedUpdateManyWithoutConnectionNestedInput
    adCampaigns?: AdCampaignUncheckedUpdateManyWithoutConnectionNestedInput
  }

  export type PlatformConnectionCreateManyInput = {
    id?: string
    clientId: string
    agencyId: string
    platform: string
    accountName: string
    accountHandle: string
    platformUserId: string
    accessToken: string
    refreshToken?: string | null
    tokenExpiresAt?: Date | string | null
    scopes?: PlatformConnectionCreatescopesInput | string[]
    isActive?: boolean
    metadata?: NullableJsonNullValueInput | InputJsonValue
    createdAt?: Date | string
    updatedAt?: Date | string
  }

  export type PlatformConnectionUpdateManyMutationInput = {
    id?: StringFieldUpdateOperationsInput | string
    clientId?: StringFieldUpdateOperationsInput | string
    agencyId?: StringFieldUpdateOperationsInput | string
    platform?: StringFieldUpdateOperationsInput | string
    accountName?: StringFieldUpdateOperationsInput | string
    accountHandle?: StringFieldUpdateOperationsInput | string
    platformUserId?: StringFieldUpdateOperationsInput | string
    accessToken?: StringFieldUpdateOperationsInput | string
    refreshToken?: NullableStringFieldUpdateOperationsInput | string | null
    tokenExpiresAt?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
    scopes?: PlatformConnectionUpdatescopesInput | string[]
    isActive?: BoolFieldUpdateOperationsInput | boolean
    metadata?: NullableJsonNullValueInput | InputJsonValue
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type PlatformConnectionUncheckedUpdateManyInput = {
    id?: StringFieldUpdateOperationsInput | string
    clientId?: StringFieldUpdateOperationsInput | string
    agencyId?: StringFieldUpdateOperationsInput | string
    platform?: StringFieldUpdateOperationsInput | string
    accountName?: StringFieldUpdateOperationsInput | string
    accountHandle?: StringFieldUpdateOperationsInput | string
    platformUserId?: StringFieldUpdateOperationsInput | string
    accessToken?: StringFieldUpdateOperationsInput | string
    refreshToken?: NullableStringFieldUpdateOperationsInput | string | null
    tokenExpiresAt?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
    scopes?: PlatformConnectionUpdatescopesInput | string[]
    isActive?: BoolFieldUpdateOperationsInput | boolean
    metadata?: NullableJsonNullValueInput | InputJsonValue
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type PublishJobCreateInput = {
    id?: string
    clientId: string
    contentItemId: string
    platform: string
    status?: string
    scheduledFor?: Date | string | null
    publishedAt?: Date | string | null
    platformPostId?: string | null
    platformPostUrl?: string | null
    error?: string | null
    retryCount?: number
    createdAt?: Date | string
    updatedAt?: Date | string
    connection: PlatformConnectionCreateNestedOneWithoutPublishJobsInput
  }

  export type PublishJobUncheckedCreateInput = {
    id?: string
    clientId: string
    connectionId: string
    contentItemId: string
    platform: string
    status?: string
    scheduledFor?: Date | string | null
    publishedAt?: Date | string | null
    platformPostId?: string | null
    platformPostUrl?: string | null
    error?: string | null
    retryCount?: number
    createdAt?: Date | string
    updatedAt?: Date | string
  }

  export type PublishJobUpdateInput = {
    id?: StringFieldUpdateOperationsInput | string
    clientId?: StringFieldUpdateOperationsInput | string
    contentItemId?: StringFieldUpdateOperationsInput | string
    platform?: StringFieldUpdateOperationsInput | string
    status?: StringFieldUpdateOperationsInput | string
    scheduledFor?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
    publishedAt?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
    platformPostId?: NullableStringFieldUpdateOperationsInput | string | null
    platformPostUrl?: NullableStringFieldUpdateOperationsInput | string | null
    error?: NullableStringFieldUpdateOperationsInput | string | null
    retryCount?: IntFieldUpdateOperationsInput | number
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
    connection?: PlatformConnectionUpdateOneRequiredWithoutPublishJobsNestedInput
  }

  export type PublishJobUncheckedUpdateInput = {
    id?: StringFieldUpdateOperationsInput | string
    clientId?: StringFieldUpdateOperationsInput | string
    connectionId?: StringFieldUpdateOperationsInput | string
    contentItemId?: StringFieldUpdateOperationsInput | string
    platform?: StringFieldUpdateOperationsInput | string
    status?: StringFieldUpdateOperationsInput | string
    scheduledFor?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
    publishedAt?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
    platformPostId?: NullableStringFieldUpdateOperationsInput | string | null
    platformPostUrl?: NullableStringFieldUpdateOperationsInput | string | null
    error?: NullableStringFieldUpdateOperationsInput | string | null
    retryCount?: IntFieldUpdateOperationsInput | number
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type PublishJobCreateManyInput = {
    id?: string
    clientId: string
    connectionId: string
    contentItemId: string
    platform: string
    status?: string
    scheduledFor?: Date | string | null
    publishedAt?: Date | string | null
    platformPostId?: string | null
    platformPostUrl?: string | null
    error?: string | null
    retryCount?: number
    createdAt?: Date | string
    updatedAt?: Date | string
  }

  export type PublishJobUpdateManyMutationInput = {
    id?: StringFieldUpdateOperationsInput | string
    clientId?: StringFieldUpdateOperationsInput | string
    contentItemId?: StringFieldUpdateOperationsInput | string
    platform?: StringFieldUpdateOperationsInput | string
    status?: StringFieldUpdateOperationsInput | string
    scheduledFor?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
    publishedAt?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
    platformPostId?: NullableStringFieldUpdateOperationsInput | string | null
    platformPostUrl?: NullableStringFieldUpdateOperationsInput | string | null
    error?: NullableStringFieldUpdateOperationsInput | string | null
    retryCount?: IntFieldUpdateOperationsInput | number
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type PublishJobUncheckedUpdateManyInput = {
    id?: StringFieldUpdateOperationsInput | string
    clientId?: StringFieldUpdateOperationsInput | string
    connectionId?: StringFieldUpdateOperationsInput | string
    contentItemId?: StringFieldUpdateOperationsInput | string
    platform?: StringFieldUpdateOperationsInput | string
    status?: StringFieldUpdateOperationsInput | string
    scheduledFor?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
    publishedAt?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
    platformPostId?: NullableStringFieldUpdateOperationsInput | string | null
    platformPostUrl?: NullableStringFieldUpdateOperationsInput | string | null
    error?: NullableStringFieldUpdateOperationsInput | string | null
    retryCount?: IntFieldUpdateOperationsInput | number
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type TrendReportCreateInput = {
    id?: string
    clientId?: string | null
    agencyId: string
    platform: string
    industry?: string | null
    reportType: string
    data: JsonNullValueInput | InputJsonValue
    aiAnalysis?: string | null
    fetchedAt?: Date | string
    expiresAt: Date | string
  }

  export type TrendReportUncheckedCreateInput = {
    id?: string
    clientId?: string | null
    agencyId: string
    platform: string
    industry?: string | null
    reportType: string
    data: JsonNullValueInput | InputJsonValue
    aiAnalysis?: string | null
    fetchedAt?: Date | string
    expiresAt: Date | string
  }

  export type TrendReportUpdateInput = {
    id?: StringFieldUpdateOperationsInput | string
    clientId?: NullableStringFieldUpdateOperationsInput | string | null
    agencyId?: StringFieldUpdateOperationsInput | string
    platform?: StringFieldUpdateOperationsInput | string
    industry?: NullableStringFieldUpdateOperationsInput | string | null
    reportType?: StringFieldUpdateOperationsInput | string
    data?: JsonNullValueInput | InputJsonValue
    aiAnalysis?: NullableStringFieldUpdateOperationsInput | string | null
    fetchedAt?: DateTimeFieldUpdateOperationsInput | Date | string
    expiresAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type TrendReportUncheckedUpdateInput = {
    id?: StringFieldUpdateOperationsInput | string
    clientId?: NullableStringFieldUpdateOperationsInput | string | null
    agencyId?: StringFieldUpdateOperationsInput | string
    platform?: StringFieldUpdateOperationsInput | string
    industry?: NullableStringFieldUpdateOperationsInput | string | null
    reportType?: StringFieldUpdateOperationsInput | string
    data?: JsonNullValueInput | InputJsonValue
    aiAnalysis?: NullableStringFieldUpdateOperationsInput | string | null
    fetchedAt?: DateTimeFieldUpdateOperationsInput | Date | string
    expiresAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type TrendReportCreateManyInput = {
    id?: string
    clientId?: string | null
    agencyId: string
    platform: string
    industry?: string | null
    reportType: string
    data: JsonNullValueInput | InputJsonValue
    aiAnalysis?: string | null
    fetchedAt?: Date | string
    expiresAt: Date | string
  }

  export type TrendReportUpdateManyMutationInput = {
    id?: StringFieldUpdateOperationsInput | string
    clientId?: NullableStringFieldUpdateOperationsInput | string | null
    agencyId?: StringFieldUpdateOperationsInput | string
    platform?: StringFieldUpdateOperationsInput | string
    industry?: NullableStringFieldUpdateOperationsInput | string | null
    reportType?: StringFieldUpdateOperationsInput | string
    data?: JsonNullValueInput | InputJsonValue
    aiAnalysis?: NullableStringFieldUpdateOperationsInput | string | null
    fetchedAt?: DateTimeFieldUpdateOperationsInput | Date | string
    expiresAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type TrendReportUncheckedUpdateManyInput = {
    id?: StringFieldUpdateOperationsInput | string
    clientId?: NullableStringFieldUpdateOperationsInput | string | null
    agencyId?: StringFieldUpdateOperationsInput | string
    platform?: StringFieldUpdateOperationsInput | string
    industry?: NullableStringFieldUpdateOperationsInput | string | null
    reportType?: StringFieldUpdateOperationsInput | string
    data?: JsonNullValueInput | InputJsonValue
    aiAnalysis?: NullableStringFieldUpdateOperationsInput | string | null
    fetchedAt?: DateTimeFieldUpdateOperationsInput | Date | string
    expiresAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type AdCampaignCreateInput = {
    id?: string
    clientId: string
    platform: string
    platformCampaignId?: string | null
    name: string
    objective: string
    status?: string
    budget: JsonNullValueInput | InputJsonValue
    targeting: JsonNullValueInput | InputJsonValue
    schedule?: NullableJsonNullValueInput | InputJsonValue
    platformData?: NullableJsonNullValueInput | InputJsonValue
    createdAt?: Date | string
    updatedAt?: Date | string
    connection: PlatformConnectionCreateNestedOneWithoutAdCampaignsInput
    adSets?: AdSetCreateNestedManyWithoutCampaignInput
  }

  export type AdCampaignUncheckedCreateInput = {
    id?: string
    clientId: string
    connectionId: string
    platform: string
    platformCampaignId?: string | null
    name: string
    objective: string
    status?: string
    budget: JsonNullValueInput | InputJsonValue
    targeting: JsonNullValueInput | InputJsonValue
    schedule?: NullableJsonNullValueInput | InputJsonValue
    platformData?: NullableJsonNullValueInput | InputJsonValue
    createdAt?: Date | string
    updatedAt?: Date | string
    adSets?: AdSetUncheckedCreateNestedManyWithoutCampaignInput
  }

  export type AdCampaignUpdateInput = {
    id?: StringFieldUpdateOperationsInput | string
    clientId?: StringFieldUpdateOperationsInput | string
    platform?: StringFieldUpdateOperationsInput | string
    platformCampaignId?: NullableStringFieldUpdateOperationsInput | string | null
    name?: StringFieldUpdateOperationsInput | string
    objective?: StringFieldUpdateOperationsInput | string
    status?: StringFieldUpdateOperationsInput | string
    budget?: JsonNullValueInput | InputJsonValue
    targeting?: JsonNullValueInput | InputJsonValue
    schedule?: NullableJsonNullValueInput | InputJsonValue
    platformData?: NullableJsonNullValueInput | InputJsonValue
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
    connection?: PlatformConnectionUpdateOneRequiredWithoutAdCampaignsNestedInput
    adSets?: AdSetUpdateManyWithoutCampaignNestedInput
  }

  export type AdCampaignUncheckedUpdateInput = {
    id?: StringFieldUpdateOperationsInput | string
    clientId?: StringFieldUpdateOperationsInput | string
    connectionId?: StringFieldUpdateOperationsInput | string
    platform?: StringFieldUpdateOperationsInput | string
    platformCampaignId?: NullableStringFieldUpdateOperationsInput | string | null
    name?: StringFieldUpdateOperationsInput | string
    objective?: StringFieldUpdateOperationsInput | string
    status?: StringFieldUpdateOperationsInput | string
    budget?: JsonNullValueInput | InputJsonValue
    targeting?: JsonNullValueInput | InputJsonValue
    schedule?: NullableJsonNullValueInput | InputJsonValue
    platformData?: NullableJsonNullValueInput | InputJsonValue
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
    adSets?: AdSetUncheckedUpdateManyWithoutCampaignNestedInput
  }

  export type AdCampaignCreateManyInput = {
    id?: string
    clientId: string
    connectionId: string
    platform: string
    platformCampaignId?: string | null
    name: string
    objective: string
    status?: string
    budget: JsonNullValueInput | InputJsonValue
    targeting: JsonNullValueInput | InputJsonValue
    schedule?: NullableJsonNullValueInput | InputJsonValue
    platformData?: NullableJsonNullValueInput | InputJsonValue
    createdAt?: Date | string
    updatedAt?: Date | string
  }

  export type AdCampaignUpdateManyMutationInput = {
    id?: StringFieldUpdateOperationsInput | string
    clientId?: StringFieldUpdateOperationsInput | string
    platform?: StringFieldUpdateOperationsInput | string
    platformCampaignId?: NullableStringFieldUpdateOperationsInput | string | null
    name?: StringFieldUpdateOperationsInput | string
    objective?: StringFieldUpdateOperationsInput | string
    status?: StringFieldUpdateOperationsInput | string
    budget?: JsonNullValueInput | InputJsonValue
    targeting?: JsonNullValueInput | InputJsonValue
    schedule?: NullableJsonNullValueInput | InputJsonValue
    platformData?: NullableJsonNullValueInput | InputJsonValue
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type AdCampaignUncheckedUpdateManyInput = {
    id?: StringFieldUpdateOperationsInput | string
    clientId?: StringFieldUpdateOperationsInput | string
    connectionId?: StringFieldUpdateOperationsInput | string
    platform?: StringFieldUpdateOperationsInput | string
    platformCampaignId?: NullableStringFieldUpdateOperationsInput | string | null
    name?: StringFieldUpdateOperationsInput | string
    objective?: StringFieldUpdateOperationsInput | string
    status?: StringFieldUpdateOperationsInput | string
    budget?: JsonNullValueInput | InputJsonValue
    targeting?: JsonNullValueInput | InputJsonValue
    schedule?: NullableJsonNullValueInput | InputJsonValue
    platformData?: NullableJsonNullValueInput | InputJsonValue
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type AdSetCreateInput = {
    id?: string
    name: string
    platformAdSetId?: string | null
    budget?: NullableJsonNullValueInput | InputJsonValue
    targeting?: NullableJsonNullValueInput | InputJsonValue
    status?: string
    createdAt?: Date | string
    updatedAt?: Date | string
    campaign: AdCampaignCreateNestedOneWithoutAdSetsInput
    ads?: AdCreateNestedManyWithoutAdSetInput
  }

  export type AdSetUncheckedCreateInput = {
    id?: string
    campaignId: string
    name: string
    platformAdSetId?: string | null
    budget?: NullableJsonNullValueInput | InputJsonValue
    targeting?: NullableJsonNullValueInput | InputJsonValue
    status?: string
    createdAt?: Date | string
    updatedAt?: Date | string
    ads?: AdUncheckedCreateNestedManyWithoutAdSetInput
  }

  export type AdSetUpdateInput = {
    id?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    platformAdSetId?: NullableStringFieldUpdateOperationsInput | string | null
    budget?: NullableJsonNullValueInput | InputJsonValue
    targeting?: NullableJsonNullValueInput | InputJsonValue
    status?: StringFieldUpdateOperationsInput | string
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
    campaign?: AdCampaignUpdateOneRequiredWithoutAdSetsNestedInput
    ads?: AdUpdateManyWithoutAdSetNestedInput
  }

  export type AdSetUncheckedUpdateInput = {
    id?: StringFieldUpdateOperationsInput | string
    campaignId?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    platformAdSetId?: NullableStringFieldUpdateOperationsInput | string | null
    budget?: NullableJsonNullValueInput | InputJsonValue
    targeting?: NullableJsonNullValueInput | InputJsonValue
    status?: StringFieldUpdateOperationsInput | string
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
    ads?: AdUncheckedUpdateManyWithoutAdSetNestedInput
  }

  export type AdSetCreateManyInput = {
    id?: string
    campaignId: string
    name: string
    platformAdSetId?: string | null
    budget?: NullableJsonNullValueInput | InputJsonValue
    targeting?: NullableJsonNullValueInput | InputJsonValue
    status?: string
    createdAt?: Date | string
    updatedAt?: Date | string
  }

  export type AdSetUpdateManyMutationInput = {
    id?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    platformAdSetId?: NullableStringFieldUpdateOperationsInput | string | null
    budget?: NullableJsonNullValueInput | InputJsonValue
    targeting?: NullableJsonNullValueInput | InputJsonValue
    status?: StringFieldUpdateOperationsInput | string
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type AdSetUncheckedUpdateManyInput = {
    id?: StringFieldUpdateOperationsInput | string
    campaignId?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    platformAdSetId?: NullableStringFieldUpdateOperationsInput | string | null
    budget?: NullableJsonNullValueInput | InputJsonValue
    targeting?: NullableJsonNullValueInput | InputJsonValue
    status?: StringFieldUpdateOperationsInput | string
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type AdCreateInput = {
    id?: string
    platformAdId?: string | null
    creativeId?: string | null
    headline?: string | null
    body?: string | null
    cta?: string | null
    destinationUrl?: string | null
    status?: string
    metrics?: NullableJsonNullValueInput | InputJsonValue
    createdAt?: Date | string
    updatedAt?: Date | string
    adSet: AdSetCreateNestedOneWithoutAdsInput
  }

  export type AdUncheckedCreateInput = {
    id?: string
    adSetId: string
    platformAdId?: string | null
    creativeId?: string | null
    headline?: string | null
    body?: string | null
    cta?: string | null
    destinationUrl?: string | null
    status?: string
    metrics?: NullableJsonNullValueInput | InputJsonValue
    createdAt?: Date | string
    updatedAt?: Date | string
  }

  export type AdUpdateInput = {
    id?: StringFieldUpdateOperationsInput | string
    platformAdId?: NullableStringFieldUpdateOperationsInput | string | null
    creativeId?: NullableStringFieldUpdateOperationsInput | string | null
    headline?: NullableStringFieldUpdateOperationsInput | string | null
    body?: NullableStringFieldUpdateOperationsInput | string | null
    cta?: NullableStringFieldUpdateOperationsInput | string | null
    destinationUrl?: NullableStringFieldUpdateOperationsInput | string | null
    status?: StringFieldUpdateOperationsInput | string
    metrics?: NullableJsonNullValueInput | InputJsonValue
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
    adSet?: AdSetUpdateOneRequiredWithoutAdsNestedInput
  }

  export type AdUncheckedUpdateInput = {
    id?: StringFieldUpdateOperationsInput | string
    adSetId?: StringFieldUpdateOperationsInput | string
    platformAdId?: NullableStringFieldUpdateOperationsInput | string | null
    creativeId?: NullableStringFieldUpdateOperationsInput | string | null
    headline?: NullableStringFieldUpdateOperationsInput | string | null
    body?: NullableStringFieldUpdateOperationsInput | string | null
    cta?: NullableStringFieldUpdateOperationsInput | string | null
    destinationUrl?: NullableStringFieldUpdateOperationsInput | string | null
    status?: StringFieldUpdateOperationsInput | string
    metrics?: NullableJsonNullValueInput | InputJsonValue
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type AdCreateManyInput = {
    id?: string
    adSetId: string
    platformAdId?: string | null
    creativeId?: string | null
    headline?: string | null
    body?: string | null
    cta?: string | null
    destinationUrl?: string | null
    status?: string
    metrics?: NullableJsonNullValueInput | InputJsonValue
    createdAt?: Date | string
    updatedAt?: Date | string
  }

  export type AdUpdateManyMutationInput = {
    id?: StringFieldUpdateOperationsInput | string
    platformAdId?: NullableStringFieldUpdateOperationsInput | string | null
    creativeId?: NullableStringFieldUpdateOperationsInput | string | null
    headline?: NullableStringFieldUpdateOperationsInput | string | null
    body?: NullableStringFieldUpdateOperationsInput | string | null
    cta?: NullableStringFieldUpdateOperationsInput | string | null
    destinationUrl?: NullableStringFieldUpdateOperationsInput | string | null
    status?: StringFieldUpdateOperationsInput | string
    metrics?: NullableJsonNullValueInput | InputJsonValue
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type AdUncheckedUpdateManyInput = {
    id?: StringFieldUpdateOperationsInput | string
    adSetId?: StringFieldUpdateOperationsInput | string
    platformAdId?: NullableStringFieldUpdateOperationsInput | string | null
    creativeId?: NullableStringFieldUpdateOperationsInput | string | null
    headline?: NullableStringFieldUpdateOperationsInput | string | null
    body?: NullableStringFieldUpdateOperationsInput | string | null
    cta?: NullableStringFieldUpdateOperationsInput | string | null
    destinationUrl?: NullableStringFieldUpdateOperationsInput | string | null
    status?: StringFieldUpdateOperationsInput | string
    metrics?: NullableJsonNullValueInput | InputJsonValue
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type StringFilter<$PrismaModel = never> = {
    equals?: string | StringFieldRefInput<$PrismaModel>
    in?: string[] | ListStringFieldRefInput<$PrismaModel>
    notIn?: string[] | ListStringFieldRefInput<$PrismaModel>
    lt?: string | StringFieldRefInput<$PrismaModel>
    lte?: string | StringFieldRefInput<$PrismaModel>
    gt?: string | StringFieldRefInput<$PrismaModel>
    gte?: string | StringFieldRefInput<$PrismaModel>
    contains?: string | StringFieldRefInput<$PrismaModel>
    startsWith?: string | StringFieldRefInput<$PrismaModel>
    endsWith?: string | StringFieldRefInput<$PrismaModel>
    mode?: QueryMode
    not?: NestedStringFilter<$PrismaModel> | string
  }

  export type StringNullableFilter<$PrismaModel = never> = {
    equals?: string | StringFieldRefInput<$PrismaModel> | null
    in?: string[] | ListStringFieldRefInput<$PrismaModel> | null
    notIn?: string[] | ListStringFieldRefInput<$PrismaModel> | null
    lt?: string | StringFieldRefInput<$PrismaModel>
    lte?: string | StringFieldRefInput<$PrismaModel>
    gt?: string | StringFieldRefInput<$PrismaModel>
    gte?: string | StringFieldRefInput<$PrismaModel>
    contains?: string | StringFieldRefInput<$PrismaModel>
    startsWith?: string | StringFieldRefInput<$PrismaModel>
    endsWith?: string | StringFieldRefInput<$PrismaModel>
    mode?: QueryMode
    not?: NestedStringNullableFilter<$PrismaModel> | string | null
  }

  export type DateTimeNullableFilter<$PrismaModel = never> = {
    equals?: Date | string | DateTimeFieldRefInput<$PrismaModel> | null
    in?: Date[] | string[] | ListDateTimeFieldRefInput<$PrismaModel> | null
    notIn?: Date[] | string[] | ListDateTimeFieldRefInput<$PrismaModel> | null
    lt?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    lte?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    gt?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    gte?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    not?: NestedDateTimeNullableFilter<$PrismaModel> | Date | string | null
  }

  export type StringNullableListFilter<$PrismaModel = never> = {
    equals?: string[] | ListStringFieldRefInput<$PrismaModel> | null
    has?: string | StringFieldRefInput<$PrismaModel> | null
    hasEvery?: string[] | ListStringFieldRefInput<$PrismaModel>
    hasSome?: string[] | ListStringFieldRefInput<$PrismaModel>
    isEmpty?: boolean
  }

  export type BoolFilter<$PrismaModel = never> = {
    equals?: boolean | BooleanFieldRefInput<$PrismaModel>
    not?: NestedBoolFilter<$PrismaModel> | boolean
  }
  export type JsonNullableFilter<$PrismaModel = never> = 
    | PatchUndefined<
        Either<Required<JsonNullableFilterBase<$PrismaModel>>, Exclude<keyof Required<JsonNullableFilterBase<$PrismaModel>>, 'path'>>,
        Required<JsonNullableFilterBase<$PrismaModel>>
      >
    | OptionalFlat<Omit<Required<JsonNullableFilterBase<$PrismaModel>>, 'path'>>

  export type JsonNullableFilterBase<$PrismaModel = never> = {
    equals?: InputJsonValue | JsonFieldRefInput<$PrismaModel> | JsonNullValueFilter
    path?: string[]
    string_contains?: string | StringFieldRefInput<$PrismaModel>
    string_starts_with?: string | StringFieldRefInput<$PrismaModel>
    string_ends_with?: string | StringFieldRefInput<$PrismaModel>
    array_contains?: InputJsonValue | JsonFieldRefInput<$PrismaModel> | null
    array_starts_with?: InputJsonValue | JsonFieldRefInput<$PrismaModel> | null
    array_ends_with?: InputJsonValue | JsonFieldRefInput<$PrismaModel> | null
    lt?: InputJsonValue | JsonFieldRefInput<$PrismaModel>
    lte?: InputJsonValue | JsonFieldRefInput<$PrismaModel>
    gt?: InputJsonValue | JsonFieldRefInput<$PrismaModel>
    gte?: InputJsonValue | JsonFieldRefInput<$PrismaModel>
    not?: InputJsonValue | JsonFieldRefInput<$PrismaModel> | JsonNullValueFilter
  }

  export type DateTimeFilter<$PrismaModel = never> = {
    equals?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    in?: Date[] | string[] | ListDateTimeFieldRefInput<$PrismaModel>
    notIn?: Date[] | string[] | ListDateTimeFieldRefInput<$PrismaModel>
    lt?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    lte?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    gt?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    gte?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    not?: NestedDateTimeFilter<$PrismaModel> | Date | string
  }

  export type PublishJobListRelationFilter = {
    every?: PublishJobWhereInput
    some?: PublishJobWhereInput
    none?: PublishJobWhereInput
  }

  export type AdCampaignListRelationFilter = {
    every?: AdCampaignWhereInput
    some?: AdCampaignWhereInput
    none?: AdCampaignWhereInput
  }

  export type SortOrderInput = {
    sort: SortOrder
    nulls?: NullsOrder
  }

  export type PublishJobOrderByRelationAggregateInput = {
    _count?: SortOrder
  }

  export type AdCampaignOrderByRelationAggregateInput = {
    _count?: SortOrder
  }

  export type PlatformConnectionClientIdPlatformPlatformUserIdCompoundUniqueInput = {
    clientId: string
    platform: string
    platformUserId: string
  }

  export type PlatformConnectionCountOrderByAggregateInput = {
    id?: SortOrder
    clientId?: SortOrder
    agencyId?: SortOrder
    platform?: SortOrder
    accountName?: SortOrder
    accountHandle?: SortOrder
    platformUserId?: SortOrder
    accessToken?: SortOrder
    refreshToken?: SortOrder
    tokenExpiresAt?: SortOrder
    scopes?: SortOrder
    isActive?: SortOrder
    metadata?: SortOrder
    createdAt?: SortOrder
    updatedAt?: SortOrder
  }

  export type PlatformConnectionMaxOrderByAggregateInput = {
    id?: SortOrder
    clientId?: SortOrder
    agencyId?: SortOrder
    platform?: SortOrder
    accountName?: SortOrder
    accountHandle?: SortOrder
    platformUserId?: SortOrder
    accessToken?: SortOrder
    refreshToken?: SortOrder
    tokenExpiresAt?: SortOrder
    isActive?: SortOrder
    createdAt?: SortOrder
    updatedAt?: SortOrder
  }

  export type PlatformConnectionMinOrderByAggregateInput = {
    id?: SortOrder
    clientId?: SortOrder
    agencyId?: SortOrder
    platform?: SortOrder
    accountName?: SortOrder
    accountHandle?: SortOrder
    platformUserId?: SortOrder
    accessToken?: SortOrder
    refreshToken?: SortOrder
    tokenExpiresAt?: SortOrder
    isActive?: SortOrder
    createdAt?: SortOrder
    updatedAt?: SortOrder
  }

  export type StringWithAggregatesFilter<$PrismaModel = never> = {
    equals?: string | StringFieldRefInput<$PrismaModel>
    in?: string[] | ListStringFieldRefInput<$PrismaModel>
    notIn?: string[] | ListStringFieldRefInput<$PrismaModel>
    lt?: string | StringFieldRefInput<$PrismaModel>
    lte?: string | StringFieldRefInput<$PrismaModel>
    gt?: string | StringFieldRefInput<$PrismaModel>
    gte?: string | StringFieldRefInput<$PrismaModel>
    contains?: string | StringFieldRefInput<$PrismaModel>
    startsWith?: string | StringFieldRefInput<$PrismaModel>
    endsWith?: string | StringFieldRefInput<$PrismaModel>
    mode?: QueryMode
    not?: NestedStringWithAggregatesFilter<$PrismaModel> | string
    _count?: NestedIntFilter<$PrismaModel>
    _min?: NestedStringFilter<$PrismaModel>
    _max?: NestedStringFilter<$PrismaModel>
  }

  export type StringNullableWithAggregatesFilter<$PrismaModel = never> = {
    equals?: string | StringFieldRefInput<$PrismaModel> | null
    in?: string[] | ListStringFieldRefInput<$PrismaModel> | null
    notIn?: string[] | ListStringFieldRefInput<$PrismaModel> | null
    lt?: string | StringFieldRefInput<$PrismaModel>
    lte?: string | StringFieldRefInput<$PrismaModel>
    gt?: string | StringFieldRefInput<$PrismaModel>
    gte?: string | StringFieldRefInput<$PrismaModel>
    contains?: string | StringFieldRefInput<$PrismaModel>
    startsWith?: string | StringFieldRefInput<$PrismaModel>
    endsWith?: string | StringFieldRefInput<$PrismaModel>
    mode?: QueryMode
    not?: NestedStringNullableWithAggregatesFilter<$PrismaModel> | string | null
    _count?: NestedIntNullableFilter<$PrismaModel>
    _min?: NestedStringNullableFilter<$PrismaModel>
    _max?: NestedStringNullableFilter<$PrismaModel>
  }

  export type DateTimeNullableWithAggregatesFilter<$PrismaModel = never> = {
    equals?: Date | string | DateTimeFieldRefInput<$PrismaModel> | null
    in?: Date[] | string[] | ListDateTimeFieldRefInput<$PrismaModel> | null
    notIn?: Date[] | string[] | ListDateTimeFieldRefInput<$PrismaModel> | null
    lt?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    lte?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    gt?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    gte?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    not?: NestedDateTimeNullableWithAggregatesFilter<$PrismaModel> | Date | string | null
    _count?: NestedIntNullableFilter<$PrismaModel>
    _min?: NestedDateTimeNullableFilter<$PrismaModel>
    _max?: NestedDateTimeNullableFilter<$PrismaModel>
  }

  export type BoolWithAggregatesFilter<$PrismaModel = never> = {
    equals?: boolean | BooleanFieldRefInput<$PrismaModel>
    not?: NestedBoolWithAggregatesFilter<$PrismaModel> | boolean
    _count?: NestedIntFilter<$PrismaModel>
    _min?: NestedBoolFilter<$PrismaModel>
    _max?: NestedBoolFilter<$PrismaModel>
  }
  export type JsonNullableWithAggregatesFilter<$PrismaModel = never> = 
    | PatchUndefined<
        Either<Required<JsonNullableWithAggregatesFilterBase<$PrismaModel>>, Exclude<keyof Required<JsonNullableWithAggregatesFilterBase<$PrismaModel>>, 'path'>>,
        Required<JsonNullableWithAggregatesFilterBase<$PrismaModel>>
      >
    | OptionalFlat<Omit<Required<JsonNullableWithAggregatesFilterBase<$PrismaModel>>, 'path'>>

  export type JsonNullableWithAggregatesFilterBase<$PrismaModel = never> = {
    equals?: InputJsonValue | JsonFieldRefInput<$PrismaModel> | JsonNullValueFilter
    path?: string[]
    string_contains?: string | StringFieldRefInput<$PrismaModel>
    string_starts_with?: string | StringFieldRefInput<$PrismaModel>
    string_ends_with?: string | StringFieldRefInput<$PrismaModel>
    array_contains?: InputJsonValue | JsonFieldRefInput<$PrismaModel> | null
    array_starts_with?: InputJsonValue | JsonFieldRefInput<$PrismaModel> | null
    array_ends_with?: InputJsonValue | JsonFieldRefInput<$PrismaModel> | null
    lt?: InputJsonValue | JsonFieldRefInput<$PrismaModel>
    lte?: InputJsonValue | JsonFieldRefInput<$PrismaModel>
    gt?: InputJsonValue | JsonFieldRefInput<$PrismaModel>
    gte?: InputJsonValue | JsonFieldRefInput<$PrismaModel>
    not?: InputJsonValue | JsonFieldRefInput<$PrismaModel> | JsonNullValueFilter
    _count?: NestedIntNullableFilter<$PrismaModel>
    _min?: NestedJsonNullableFilter<$PrismaModel>
    _max?: NestedJsonNullableFilter<$PrismaModel>
  }

  export type DateTimeWithAggregatesFilter<$PrismaModel = never> = {
    equals?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    in?: Date[] | string[] | ListDateTimeFieldRefInput<$PrismaModel>
    notIn?: Date[] | string[] | ListDateTimeFieldRefInput<$PrismaModel>
    lt?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    lte?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    gt?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    gte?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    not?: NestedDateTimeWithAggregatesFilter<$PrismaModel> | Date | string
    _count?: NestedIntFilter<$PrismaModel>
    _min?: NestedDateTimeFilter<$PrismaModel>
    _max?: NestedDateTimeFilter<$PrismaModel>
  }

  export type IntFilter<$PrismaModel = never> = {
    equals?: number | IntFieldRefInput<$PrismaModel>
    in?: number[] | ListIntFieldRefInput<$PrismaModel>
    notIn?: number[] | ListIntFieldRefInput<$PrismaModel>
    lt?: number | IntFieldRefInput<$PrismaModel>
    lte?: number | IntFieldRefInput<$PrismaModel>
    gt?: number | IntFieldRefInput<$PrismaModel>
    gte?: number | IntFieldRefInput<$PrismaModel>
    not?: NestedIntFilter<$PrismaModel> | number
  }

  export type PlatformConnectionRelationFilter = {
    is?: PlatformConnectionWhereInput
    isNot?: PlatformConnectionWhereInput
  }

  export type PublishJobCountOrderByAggregateInput = {
    id?: SortOrder
    clientId?: SortOrder
    connectionId?: SortOrder
    contentItemId?: SortOrder
    platform?: SortOrder
    status?: SortOrder
    scheduledFor?: SortOrder
    publishedAt?: SortOrder
    platformPostId?: SortOrder
    platformPostUrl?: SortOrder
    error?: SortOrder
    retryCount?: SortOrder
    createdAt?: SortOrder
    updatedAt?: SortOrder
  }

  export type PublishJobAvgOrderByAggregateInput = {
    retryCount?: SortOrder
  }

  export type PublishJobMaxOrderByAggregateInput = {
    id?: SortOrder
    clientId?: SortOrder
    connectionId?: SortOrder
    contentItemId?: SortOrder
    platform?: SortOrder
    status?: SortOrder
    scheduledFor?: SortOrder
    publishedAt?: SortOrder
    platformPostId?: SortOrder
    platformPostUrl?: SortOrder
    error?: SortOrder
    retryCount?: SortOrder
    createdAt?: SortOrder
    updatedAt?: SortOrder
  }

  export type PublishJobMinOrderByAggregateInput = {
    id?: SortOrder
    clientId?: SortOrder
    connectionId?: SortOrder
    contentItemId?: SortOrder
    platform?: SortOrder
    status?: SortOrder
    scheduledFor?: SortOrder
    publishedAt?: SortOrder
    platformPostId?: SortOrder
    platformPostUrl?: SortOrder
    error?: SortOrder
    retryCount?: SortOrder
    createdAt?: SortOrder
    updatedAt?: SortOrder
  }

  export type PublishJobSumOrderByAggregateInput = {
    retryCount?: SortOrder
  }

  export type IntWithAggregatesFilter<$PrismaModel = never> = {
    equals?: number | IntFieldRefInput<$PrismaModel>
    in?: number[] | ListIntFieldRefInput<$PrismaModel>
    notIn?: number[] | ListIntFieldRefInput<$PrismaModel>
    lt?: number | IntFieldRefInput<$PrismaModel>
    lte?: number | IntFieldRefInput<$PrismaModel>
    gt?: number | IntFieldRefInput<$PrismaModel>
    gte?: number | IntFieldRefInput<$PrismaModel>
    not?: NestedIntWithAggregatesFilter<$PrismaModel> | number
    _count?: NestedIntFilter<$PrismaModel>
    _avg?: NestedFloatFilter<$PrismaModel>
    _sum?: NestedIntFilter<$PrismaModel>
    _min?: NestedIntFilter<$PrismaModel>
    _max?: NestedIntFilter<$PrismaModel>
  }
  export type JsonFilter<$PrismaModel = never> = 
    | PatchUndefined<
        Either<Required<JsonFilterBase<$PrismaModel>>, Exclude<keyof Required<JsonFilterBase<$PrismaModel>>, 'path'>>,
        Required<JsonFilterBase<$PrismaModel>>
      >
    | OptionalFlat<Omit<Required<JsonFilterBase<$PrismaModel>>, 'path'>>

  export type JsonFilterBase<$PrismaModel = never> = {
    equals?: InputJsonValue | JsonFieldRefInput<$PrismaModel> | JsonNullValueFilter
    path?: string[]
    string_contains?: string | StringFieldRefInput<$PrismaModel>
    string_starts_with?: string | StringFieldRefInput<$PrismaModel>
    string_ends_with?: string | StringFieldRefInput<$PrismaModel>
    array_contains?: InputJsonValue | JsonFieldRefInput<$PrismaModel> | null
    array_starts_with?: InputJsonValue | JsonFieldRefInput<$PrismaModel> | null
    array_ends_with?: InputJsonValue | JsonFieldRefInput<$PrismaModel> | null
    lt?: InputJsonValue | JsonFieldRefInput<$PrismaModel>
    lte?: InputJsonValue | JsonFieldRefInput<$PrismaModel>
    gt?: InputJsonValue | JsonFieldRefInput<$PrismaModel>
    gte?: InputJsonValue | JsonFieldRefInput<$PrismaModel>
    not?: InputJsonValue | JsonFieldRefInput<$PrismaModel> | JsonNullValueFilter
  }

  export type TrendReportCountOrderByAggregateInput = {
    id?: SortOrder
    clientId?: SortOrder
    agencyId?: SortOrder
    platform?: SortOrder
    industry?: SortOrder
    reportType?: SortOrder
    data?: SortOrder
    aiAnalysis?: SortOrder
    fetchedAt?: SortOrder
    expiresAt?: SortOrder
  }

  export type TrendReportMaxOrderByAggregateInput = {
    id?: SortOrder
    clientId?: SortOrder
    agencyId?: SortOrder
    platform?: SortOrder
    industry?: SortOrder
    reportType?: SortOrder
    aiAnalysis?: SortOrder
    fetchedAt?: SortOrder
    expiresAt?: SortOrder
  }

  export type TrendReportMinOrderByAggregateInput = {
    id?: SortOrder
    clientId?: SortOrder
    agencyId?: SortOrder
    platform?: SortOrder
    industry?: SortOrder
    reportType?: SortOrder
    aiAnalysis?: SortOrder
    fetchedAt?: SortOrder
    expiresAt?: SortOrder
  }
  export type JsonWithAggregatesFilter<$PrismaModel = never> = 
    | PatchUndefined<
        Either<Required<JsonWithAggregatesFilterBase<$PrismaModel>>, Exclude<keyof Required<JsonWithAggregatesFilterBase<$PrismaModel>>, 'path'>>,
        Required<JsonWithAggregatesFilterBase<$PrismaModel>>
      >
    | OptionalFlat<Omit<Required<JsonWithAggregatesFilterBase<$PrismaModel>>, 'path'>>

  export type JsonWithAggregatesFilterBase<$PrismaModel = never> = {
    equals?: InputJsonValue | JsonFieldRefInput<$PrismaModel> | JsonNullValueFilter
    path?: string[]
    string_contains?: string | StringFieldRefInput<$PrismaModel>
    string_starts_with?: string | StringFieldRefInput<$PrismaModel>
    string_ends_with?: string | StringFieldRefInput<$PrismaModel>
    array_contains?: InputJsonValue | JsonFieldRefInput<$PrismaModel> | null
    array_starts_with?: InputJsonValue | JsonFieldRefInput<$PrismaModel> | null
    array_ends_with?: InputJsonValue | JsonFieldRefInput<$PrismaModel> | null
    lt?: InputJsonValue | JsonFieldRefInput<$PrismaModel>
    lte?: InputJsonValue | JsonFieldRefInput<$PrismaModel>
    gt?: InputJsonValue | JsonFieldRefInput<$PrismaModel>
    gte?: InputJsonValue | JsonFieldRefInput<$PrismaModel>
    not?: InputJsonValue | JsonFieldRefInput<$PrismaModel> | JsonNullValueFilter
    _count?: NestedIntFilter<$PrismaModel>
    _min?: NestedJsonFilter<$PrismaModel>
    _max?: NestedJsonFilter<$PrismaModel>
  }

  export type AdSetListRelationFilter = {
    every?: AdSetWhereInput
    some?: AdSetWhereInput
    none?: AdSetWhereInput
  }

  export type AdSetOrderByRelationAggregateInput = {
    _count?: SortOrder
  }

  export type AdCampaignCountOrderByAggregateInput = {
    id?: SortOrder
    clientId?: SortOrder
    connectionId?: SortOrder
    platform?: SortOrder
    platformCampaignId?: SortOrder
    name?: SortOrder
    objective?: SortOrder
    status?: SortOrder
    budget?: SortOrder
    targeting?: SortOrder
    schedule?: SortOrder
    platformData?: SortOrder
    createdAt?: SortOrder
    updatedAt?: SortOrder
  }

  export type AdCampaignMaxOrderByAggregateInput = {
    id?: SortOrder
    clientId?: SortOrder
    connectionId?: SortOrder
    platform?: SortOrder
    platformCampaignId?: SortOrder
    name?: SortOrder
    objective?: SortOrder
    status?: SortOrder
    createdAt?: SortOrder
    updatedAt?: SortOrder
  }

  export type AdCampaignMinOrderByAggregateInput = {
    id?: SortOrder
    clientId?: SortOrder
    connectionId?: SortOrder
    platform?: SortOrder
    platformCampaignId?: SortOrder
    name?: SortOrder
    objective?: SortOrder
    status?: SortOrder
    createdAt?: SortOrder
    updatedAt?: SortOrder
  }

  export type AdCampaignRelationFilter = {
    is?: AdCampaignWhereInput
    isNot?: AdCampaignWhereInput
  }

  export type AdListRelationFilter = {
    every?: AdWhereInput
    some?: AdWhereInput
    none?: AdWhereInput
  }

  export type AdOrderByRelationAggregateInput = {
    _count?: SortOrder
  }

  export type AdSetCountOrderByAggregateInput = {
    id?: SortOrder
    campaignId?: SortOrder
    name?: SortOrder
    platformAdSetId?: SortOrder
    budget?: SortOrder
    targeting?: SortOrder
    status?: SortOrder
    createdAt?: SortOrder
    updatedAt?: SortOrder
  }

  export type AdSetMaxOrderByAggregateInput = {
    id?: SortOrder
    campaignId?: SortOrder
    name?: SortOrder
    platformAdSetId?: SortOrder
    status?: SortOrder
    createdAt?: SortOrder
    updatedAt?: SortOrder
  }

  export type AdSetMinOrderByAggregateInput = {
    id?: SortOrder
    campaignId?: SortOrder
    name?: SortOrder
    platformAdSetId?: SortOrder
    status?: SortOrder
    createdAt?: SortOrder
    updatedAt?: SortOrder
  }

  export type AdSetRelationFilter = {
    is?: AdSetWhereInput
    isNot?: AdSetWhereInput
  }

  export type AdCountOrderByAggregateInput = {
    id?: SortOrder
    adSetId?: SortOrder
    platformAdId?: SortOrder
    creativeId?: SortOrder
    headline?: SortOrder
    body?: SortOrder
    cta?: SortOrder
    destinationUrl?: SortOrder
    status?: SortOrder
    metrics?: SortOrder
    createdAt?: SortOrder
    updatedAt?: SortOrder
  }

  export type AdMaxOrderByAggregateInput = {
    id?: SortOrder
    adSetId?: SortOrder
    platformAdId?: SortOrder
    creativeId?: SortOrder
    headline?: SortOrder
    body?: SortOrder
    cta?: SortOrder
    destinationUrl?: SortOrder
    status?: SortOrder
    createdAt?: SortOrder
    updatedAt?: SortOrder
  }

  export type AdMinOrderByAggregateInput = {
    id?: SortOrder
    adSetId?: SortOrder
    platformAdId?: SortOrder
    creativeId?: SortOrder
    headline?: SortOrder
    body?: SortOrder
    cta?: SortOrder
    destinationUrl?: SortOrder
    status?: SortOrder
    createdAt?: SortOrder
    updatedAt?: SortOrder
  }

  export type PlatformConnectionCreatescopesInput = {
    set: string[]
  }

  export type PublishJobCreateNestedManyWithoutConnectionInput = {
    create?: XOR<PublishJobCreateWithoutConnectionInput, PublishJobUncheckedCreateWithoutConnectionInput> | PublishJobCreateWithoutConnectionInput[] | PublishJobUncheckedCreateWithoutConnectionInput[]
    connectOrCreate?: PublishJobCreateOrConnectWithoutConnectionInput | PublishJobCreateOrConnectWithoutConnectionInput[]
    createMany?: PublishJobCreateManyConnectionInputEnvelope
    connect?: PublishJobWhereUniqueInput | PublishJobWhereUniqueInput[]
  }

  export type AdCampaignCreateNestedManyWithoutConnectionInput = {
    create?: XOR<AdCampaignCreateWithoutConnectionInput, AdCampaignUncheckedCreateWithoutConnectionInput> | AdCampaignCreateWithoutConnectionInput[] | AdCampaignUncheckedCreateWithoutConnectionInput[]
    connectOrCreate?: AdCampaignCreateOrConnectWithoutConnectionInput | AdCampaignCreateOrConnectWithoutConnectionInput[]
    createMany?: AdCampaignCreateManyConnectionInputEnvelope
    connect?: AdCampaignWhereUniqueInput | AdCampaignWhereUniqueInput[]
  }

  export type PublishJobUncheckedCreateNestedManyWithoutConnectionInput = {
    create?: XOR<PublishJobCreateWithoutConnectionInput, PublishJobUncheckedCreateWithoutConnectionInput> | PublishJobCreateWithoutConnectionInput[] | PublishJobUncheckedCreateWithoutConnectionInput[]
    connectOrCreate?: PublishJobCreateOrConnectWithoutConnectionInput | PublishJobCreateOrConnectWithoutConnectionInput[]
    createMany?: PublishJobCreateManyConnectionInputEnvelope
    connect?: PublishJobWhereUniqueInput | PublishJobWhereUniqueInput[]
  }

  export type AdCampaignUncheckedCreateNestedManyWithoutConnectionInput = {
    create?: XOR<AdCampaignCreateWithoutConnectionInput, AdCampaignUncheckedCreateWithoutConnectionInput> | AdCampaignCreateWithoutConnectionInput[] | AdCampaignUncheckedCreateWithoutConnectionInput[]
    connectOrCreate?: AdCampaignCreateOrConnectWithoutConnectionInput | AdCampaignCreateOrConnectWithoutConnectionInput[]
    createMany?: AdCampaignCreateManyConnectionInputEnvelope
    connect?: AdCampaignWhereUniqueInput | AdCampaignWhereUniqueInput[]
  }

  export type StringFieldUpdateOperationsInput = {
    set?: string
  }

  export type NullableStringFieldUpdateOperationsInput = {
    set?: string | null
  }

  export type NullableDateTimeFieldUpdateOperationsInput = {
    set?: Date | string | null
  }

  export type PlatformConnectionUpdatescopesInput = {
    set?: string[]
    push?: string | string[]
  }

  export type BoolFieldUpdateOperationsInput = {
    set?: boolean
  }

  export type DateTimeFieldUpdateOperationsInput = {
    set?: Date | string
  }

  export type PublishJobUpdateManyWithoutConnectionNestedInput = {
    create?: XOR<PublishJobCreateWithoutConnectionInput, PublishJobUncheckedCreateWithoutConnectionInput> | PublishJobCreateWithoutConnectionInput[] | PublishJobUncheckedCreateWithoutConnectionInput[]
    connectOrCreate?: PublishJobCreateOrConnectWithoutConnectionInput | PublishJobCreateOrConnectWithoutConnectionInput[]
    upsert?: PublishJobUpsertWithWhereUniqueWithoutConnectionInput | PublishJobUpsertWithWhereUniqueWithoutConnectionInput[]
    createMany?: PublishJobCreateManyConnectionInputEnvelope
    set?: PublishJobWhereUniqueInput | PublishJobWhereUniqueInput[]
    disconnect?: PublishJobWhereUniqueInput | PublishJobWhereUniqueInput[]
    delete?: PublishJobWhereUniqueInput | PublishJobWhereUniqueInput[]
    connect?: PublishJobWhereUniqueInput | PublishJobWhereUniqueInput[]
    update?: PublishJobUpdateWithWhereUniqueWithoutConnectionInput | PublishJobUpdateWithWhereUniqueWithoutConnectionInput[]
    updateMany?: PublishJobUpdateManyWithWhereWithoutConnectionInput | PublishJobUpdateManyWithWhereWithoutConnectionInput[]
    deleteMany?: PublishJobScalarWhereInput | PublishJobScalarWhereInput[]
  }

  export type AdCampaignUpdateManyWithoutConnectionNestedInput = {
    create?: XOR<AdCampaignCreateWithoutConnectionInput, AdCampaignUncheckedCreateWithoutConnectionInput> | AdCampaignCreateWithoutConnectionInput[] | AdCampaignUncheckedCreateWithoutConnectionInput[]
    connectOrCreate?: AdCampaignCreateOrConnectWithoutConnectionInput | AdCampaignCreateOrConnectWithoutConnectionInput[]
    upsert?: AdCampaignUpsertWithWhereUniqueWithoutConnectionInput | AdCampaignUpsertWithWhereUniqueWithoutConnectionInput[]
    createMany?: AdCampaignCreateManyConnectionInputEnvelope
    set?: AdCampaignWhereUniqueInput | AdCampaignWhereUniqueInput[]
    disconnect?: AdCampaignWhereUniqueInput | AdCampaignWhereUniqueInput[]
    delete?: AdCampaignWhereUniqueInput | AdCampaignWhereUniqueInput[]
    connect?: AdCampaignWhereUniqueInput | AdCampaignWhereUniqueInput[]
    update?: AdCampaignUpdateWithWhereUniqueWithoutConnectionInput | AdCampaignUpdateWithWhereUniqueWithoutConnectionInput[]
    updateMany?: AdCampaignUpdateManyWithWhereWithoutConnectionInput | AdCampaignUpdateManyWithWhereWithoutConnectionInput[]
    deleteMany?: AdCampaignScalarWhereInput | AdCampaignScalarWhereInput[]
  }

  export type PublishJobUncheckedUpdateManyWithoutConnectionNestedInput = {
    create?: XOR<PublishJobCreateWithoutConnectionInput, PublishJobUncheckedCreateWithoutConnectionInput> | PublishJobCreateWithoutConnectionInput[] | PublishJobUncheckedCreateWithoutConnectionInput[]
    connectOrCreate?: PublishJobCreateOrConnectWithoutConnectionInput | PublishJobCreateOrConnectWithoutConnectionInput[]
    upsert?: PublishJobUpsertWithWhereUniqueWithoutConnectionInput | PublishJobUpsertWithWhereUniqueWithoutConnectionInput[]
    createMany?: PublishJobCreateManyConnectionInputEnvelope
    set?: PublishJobWhereUniqueInput | PublishJobWhereUniqueInput[]
    disconnect?: PublishJobWhereUniqueInput | PublishJobWhereUniqueInput[]
    delete?: PublishJobWhereUniqueInput | PublishJobWhereUniqueInput[]
    connect?: PublishJobWhereUniqueInput | PublishJobWhereUniqueInput[]
    update?: PublishJobUpdateWithWhereUniqueWithoutConnectionInput | PublishJobUpdateWithWhereUniqueWithoutConnectionInput[]
    updateMany?: PublishJobUpdateManyWithWhereWithoutConnectionInput | PublishJobUpdateManyWithWhereWithoutConnectionInput[]
    deleteMany?: PublishJobScalarWhereInput | PublishJobScalarWhereInput[]
  }

  export type AdCampaignUncheckedUpdateManyWithoutConnectionNestedInput = {
    create?: XOR<AdCampaignCreateWithoutConnectionInput, AdCampaignUncheckedCreateWithoutConnectionInput> | AdCampaignCreateWithoutConnectionInput[] | AdCampaignUncheckedCreateWithoutConnectionInput[]
    connectOrCreate?: AdCampaignCreateOrConnectWithoutConnectionInput | AdCampaignCreateOrConnectWithoutConnectionInput[]
    upsert?: AdCampaignUpsertWithWhereUniqueWithoutConnectionInput | AdCampaignUpsertWithWhereUniqueWithoutConnectionInput[]
    createMany?: AdCampaignCreateManyConnectionInputEnvelope
    set?: AdCampaignWhereUniqueInput | AdCampaignWhereUniqueInput[]
    disconnect?: AdCampaignWhereUniqueInput | AdCampaignWhereUniqueInput[]
    delete?: AdCampaignWhereUniqueInput | AdCampaignWhereUniqueInput[]
    connect?: AdCampaignWhereUniqueInput | AdCampaignWhereUniqueInput[]
    update?: AdCampaignUpdateWithWhereUniqueWithoutConnectionInput | AdCampaignUpdateWithWhereUniqueWithoutConnectionInput[]
    updateMany?: AdCampaignUpdateManyWithWhereWithoutConnectionInput | AdCampaignUpdateManyWithWhereWithoutConnectionInput[]
    deleteMany?: AdCampaignScalarWhereInput | AdCampaignScalarWhereInput[]
  }

  export type PlatformConnectionCreateNestedOneWithoutPublishJobsInput = {
    create?: XOR<PlatformConnectionCreateWithoutPublishJobsInput, PlatformConnectionUncheckedCreateWithoutPublishJobsInput>
    connectOrCreate?: PlatformConnectionCreateOrConnectWithoutPublishJobsInput
    connect?: PlatformConnectionWhereUniqueInput
  }

  export type IntFieldUpdateOperationsInput = {
    set?: number
    increment?: number
    decrement?: number
    multiply?: number
    divide?: number
  }

  export type PlatformConnectionUpdateOneRequiredWithoutPublishJobsNestedInput = {
    create?: XOR<PlatformConnectionCreateWithoutPublishJobsInput, PlatformConnectionUncheckedCreateWithoutPublishJobsInput>
    connectOrCreate?: PlatformConnectionCreateOrConnectWithoutPublishJobsInput
    upsert?: PlatformConnectionUpsertWithoutPublishJobsInput
    connect?: PlatformConnectionWhereUniqueInput
    update?: XOR<XOR<PlatformConnectionUpdateToOneWithWhereWithoutPublishJobsInput, PlatformConnectionUpdateWithoutPublishJobsInput>, PlatformConnectionUncheckedUpdateWithoutPublishJobsInput>
  }

  export type PlatformConnectionCreateNestedOneWithoutAdCampaignsInput = {
    create?: XOR<PlatformConnectionCreateWithoutAdCampaignsInput, PlatformConnectionUncheckedCreateWithoutAdCampaignsInput>
    connectOrCreate?: PlatformConnectionCreateOrConnectWithoutAdCampaignsInput
    connect?: PlatformConnectionWhereUniqueInput
  }

  export type AdSetCreateNestedManyWithoutCampaignInput = {
    create?: XOR<AdSetCreateWithoutCampaignInput, AdSetUncheckedCreateWithoutCampaignInput> | AdSetCreateWithoutCampaignInput[] | AdSetUncheckedCreateWithoutCampaignInput[]
    connectOrCreate?: AdSetCreateOrConnectWithoutCampaignInput | AdSetCreateOrConnectWithoutCampaignInput[]
    createMany?: AdSetCreateManyCampaignInputEnvelope
    connect?: AdSetWhereUniqueInput | AdSetWhereUniqueInput[]
  }

  export type AdSetUncheckedCreateNestedManyWithoutCampaignInput = {
    create?: XOR<AdSetCreateWithoutCampaignInput, AdSetUncheckedCreateWithoutCampaignInput> | AdSetCreateWithoutCampaignInput[] | AdSetUncheckedCreateWithoutCampaignInput[]
    connectOrCreate?: AdSetCreateOrConnectWithoutCampaignInput | AdSetCreateOrConnectWithoutCampaignInput[]
    createMany?: AdSetCreateManyCampaignInputEnvelope
    connect?: AdSetWhereUniqueInput | AdSetWhereUniqueInput[]
  }

  export type PlatformConnectionUpdateOneRequiredWithoutAdCampaignsNestedInput = {
    create?: XOR<PlatformConnectionCreateWithoutAdCampaignsInput, PlatformConnectionUncheckedCreateWithoutAdCampaignsInput>
    connectOrCreate?: PlatformConnectionCreateOrConnectWithoutAdCampaignsInput
    upsert?: PlatformConnectionUpsertWithoutAdCampaignsInput
    connect?: PlatformConnectionWhereUniqueInput
    update?: XOR<XOR<PlatformConnectionUpdateToOneWithWhereWithoutAdCampaignsInput, PlatformConnectionUpdateWithoutAdCampaignsInput>, PlatformConnectionUncheckedUpdateWithoutAdCampaignsInput>
  }

  export type AdSetUpdateManyWithoutCampaignNestedInput = {
    create?: XOR<AdSetCreateWithoutCampaignInput, AdSetUncheckedCreateWithoutCampaignInput> | AdSetCreateWithoutCampaignInput[] | AdSetUncheckedCreateWithoutCampaignInput[]
    connectOrCreate?: AdSetCreateOrConnectWithoutCampaignInput | AdSetCreateOrConnectWithoutCampaignInput[]
    upsert?: AdSetUpsertWithWhereUniqueWithoutCampaignInput | AdSetUpsertWithWhereUniqueWithoutCampaignInput[]
    createMany?: AdSetCreateManyCampaignInputEnvelope
    set?: AdSetWhereUniqueInput | AdSetWhereUniqueInput[]
    disconnect?: AdSetWhereUniqueInput | AdSetWhereUniqueInput[]
    delete?: AdSetWhereUniqueInput | AdSetWhereUniqueInput[]
    connect?: AdSetWhereUniqueInput | AdSetWhereUniqueInput[]
    update?: AdSetUpdateWithWhereUniqueWithoutCampaignInput | AdSetUpdateWithWhereUniqueWithoutCampaignInput[]
    updateMany?: AdSetUpdateManyWithWhereWithoutCampaignInput | AdSetUpdateManyWithWhereWithoutCampaignInput[]
    deleteMany?: AdSetScalarWhereInput | AdSetScalarWhereInput[]
  }

  export type AdSetUncheckedUpdateManyWithoutCampaignNestedInput = {
    create?: XOR<AdSetCreateWithoutCampaignInput, AdSetUncheckedCreateWithoutCampaignInput> | AdSetCreateWithoutCampaignInput[] | AdSetUncheckedCreateWithoutCampaignInput[]
    connectOrCreate?: AdSetCreateOrConnectWithoutCampaignInput | AdSetCreateOrConnectWithoutCampaignInput[]
    upsert?: AdSetUpsertWithWhereUniqueWithoutCampaignInput | AdSetUpsertWithWhereUniqueWithoutCampaignInput[]
    createMany?: AdSetCreateManyCampaignInputEnvelope
    set?: AdSetWhereUniqueInput | AdSetWhereUniqueInput[]
    disconnect?: AdSetWhereUniqueInput | AdSetWhereUniqueInput[]
    delete?: AdSetWhereUniqueInput | AdSetWhereUniqueInput[]
    connect?: AdSetWhereUniqueInput | AdSetWhereUniqueInput[]
    update?: AdSetUpdateWithWhereUniqueWithoutCampaignInput | AdSetUpdateWithWhereUniqueWithoutCampaignInput[]
    updateMany?: AdSetUpdateManyWithWhereWithoutCampaignInput | AdSetUpdateManyWithWhereWithoutCampaignInput[]
    deleteMany?: AdSetScalarWhereInput | AdSetScalarWhereInput[]
  }

  export type AdCampaignCreateNestedOneWithoutAdSetsInput = {
    create?: XOR<AdCampaignCreateWithoutAdSetsInput, AdCampaignUncheckedCreateWithoutAdSetsInput>
    connectOrCreate?: AdCampaignCreateOrConnectWithoutAdSetsInput
    connect?: AdCampaignWhereUniqueInput
  }

  export type AdCreateNestedManyWithoutAdSetInput = {
    create?: XOR<AdCreateWithoutAdSetInput, AdUncheckedCreateWithoutAdSetInput> | AdCreateWithoutAdSetInput[] | AdUncheckedCreateWithoutAdSetInput[]
    connectOrCreate?: AdCreateOrConnectWithoutAdSetInput | AdCreateOrConnectWithoutAdSetInput[]
    createMany?: AdCreateManyAdSetInputEnvelope
    connect?: AdWhereUniqueInput | AdWhereUniqueInput[]
  }

  export type AdUncheckedCreateNestedManyWithoutAdSetInput = {
    create?: XOR<AdCreateWithoutAdSetInput, AdUncheckedCreateWithoutAdSetInput> | AdCreateWithoutAdSetInput[] | AdUncheckedCreateWithoutAdSetInput[]
    connectOrCreate?: AdCreateOrConnectWithoutAdSetInput | AdCreateOrConnectWithoutAdSetInput[]
    createMany?: AdCreateManyAdSetInputEnvelope
    connect?: AdWhereUniqueInput | AdWhereUniqueInput[]
  }

  export type AdCampaignUpdateOneRequiredWithoutAdSetsNestedInput = {
    create?: XOR<AdCampaignCreateWithoutAdSetsInput, AdCampaignUncheckedCreateWithoutAdSetsInput>
    connectOrCreate?: AdCampaignCreateOrConnectWithoutAdSetsInput
    upsert?: AdCampaignUpsertWithoutAdSetsInput
    connect?: AdCampaignWhereUniqueInput
    update?: XOR<XOR<AdCampaignUpdateToOneWithWhereWithoutAdSetsInput, AdCampaignUpdateWithoutAdSetsInput>, AdCampaignUncheckedUpdateWithoutAdSetsInput>
  }

  export type AdUpdateManyWithoutAdSetNestedInput = {
    create?: XOR<AdCreateWithoutAdSetInput, AdUncheckedCreateWithoutAdSetInput> | AdCreateWithoutAdSetInput[] | AdUncheckedCreateWithoutAdSetInput[]
    connectOrCreate?: AdCreateOrConnectWithoutAdSetInput | AdCreateOrConnectWithoutAdSetInput[]
    upsert?: AdUpsertWithWhereUniqueWithoutAdSetInput | AdUpsertWithWhereUniqueWithoutAdSetInput[]
    createMany?: AdCreateManyAdSetInputEnvelope
    set?: AdWhereUniqueInput | AdWhereUniqueInput[]
    disconnect?: AdWhereUniqueInput | AdWhereUniqueInput[]
    delete?: AdWhereUniqueInput | AdWhereUniqueInput[]
    connect?: AdWhereUniqueInput | AdWhereUniqueInput[]
    update?: AdUpdateWithWhereUniqueWithoutAdSetInput | AdUpdateWithWhereUniqueWithoutAdSetInput[]
    updateMany?: AdUpdateManyWithWhereWithoutAdSetInput | AdUpdateManyWithWhereWithoutAdSetInput[]
    deleteMany?: AdScalarWhereInput | AdScalarWhereInput[]
  }

  export type AdUncheckedUpdateManyWithoutAdSetNestedInput = {
    create?: XOR<AdCreateWithoutAdSetInput, AdUncheckedCreateWithoutAdSetInput> | AdCreateWithoutAdSetInput[] | AdUncheckedCreateWithoutAdSetInput[]
    connectOrCreate?: AdCreateOrConnectWithoutAdSetInput | AdCreateOrConnectWithoutAdSetInput[]
    upsert?: AdUpsertWithWhereUniqueWithoutAdSetInput | AdUpsertWithWhereUniqueWithoutAdSetInput[]
    createMany?: AdCreateManyAdSetInputEnvelope
    set?: AdWhereUniqueInput | AdWhereUniqueInput[]
    disconnect?: AdWhereUniqueInput | AdWhereUniqueInput[]
    delete?: AdWhereUniqueInput | AdWhereUniqueInput[]
    connect?: AdWhereUniqueInput | AdWhereUniqueInput[]
    update?: AdUpdateWithWhereUniqueWithoutAdSetInput | AdUpdateWithWhereUniqueWithoutAdSetInput[]
    updateMany?: AdUpdateManyWithWhereWithoutAdSetInput | AdUpdateManyWithWhereWithoutAdSetInput[]
    deleteMany?: AdScalarWhereInput | AdScalarWhereInput[]
  }

  export type AdSetCreateNestedOneWithoutAdsInput = {
    create?: XOR<AdSetCreateWithoutAdsInput, AdSetUncheckedCreateWithoutAdsInput>
    connectOrCreate?: AdSetCreateOrConnectWithoutAdsInput
    connect?: AdSetWhereUniqueInput
  }

  export type AdSetUpdateOneRequiredWithoutAdsNestedInput = {
    create?: XOR<AdSetCreateWithoutAdsInput, AdSetUncheckedCreateWithoutAdsInput>
    connectOrCreate?: AdSetCreateOrConnectWithoutAdsInput
    upsert?: AdSetUpsertWithoutAdsInput
    connect?: AdSetWhereUniqueInput
    update?: XOR<XOR<AdSetUpdateToOneWithWhereWithoutAdsInput, AdSetUpdateWithoutAdsInput>, AdSetUncheckedUpdateWithoutAdsInput>
  }

  export type NestedStringFilter<$PrismaModel = never> = {
    equals?: string | StringFieldRefInput<$PrismaModel>
    in?: string[] | ListStringFieldRefInput<$PrismaModel>
    notIn?: string[] | ListStringFieldRefInput<$PrismaModel>
    lt?: string | StringFieldRefInput<$PrismaModel>
    lte?: string | StringFieldRefInput<$PrismaModel>
    gt?: string | StringFieldRefInput<$PrismaModel>
    gte?: string | StringFieldRefInput<$PrismaModel>
    contains?: string | StringFieldRefInput<$PrismaModel>
    startsWith?: string | StringFieldRefInput<$PrismaModel>
    endsWith?: string | StringFieldRefInput<$PrismaModel>
    not?: NestedStringFilter<$PrismaModel> | string
  }

  export type NestedStringNullableFilter<$PrismaModel = never> = {
    equals?: string | StringFieldRefInput<$PrismaModel> | null
    in?: string[] | ListStringFieldRefInput<$PrismaModel> | null
    notIn?: string[] | ListStringFieldRefInput<$PrismaModel> | null
    lt?: string | StringFieldRefInput<$PrismaModel>
    lte?: string | StringFieldRefInput<$PrismaModel>
    gt?: string | StringFieldRefInput<$PrismaModel>
    gte?: string | StringFieldRefInput<$PrismaModel>
    contains?: string | StringFieldRefInput<$PrismaModel>
    startsWith?: string | StringFieldRefInput<$PrismaModel>
    endsWith?: string | StringFieldRefInput<$PrismaModel>
    not?: NestedStringNullableFilter<$PrismaModel> | string | null
  }

  export type NestedDateTimeNullableFilter<$PrismaModel = never> = {
    equals?: Date | string | DateTimeFieldRefInput<$PrismaModel> | null
    in?: Date[] | string[] | ListDateTimeFieldRefInput<$PrismaModel> | null
    notIn?: Date[] | string[] | ListDateTimeFieldRefInput<$PrismaModel> | null
    lt?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    lte?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    gt?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    gte?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    not?: NestedDateTimeNullableFilter<$PrismaModel> | Date | string | null
  }

  export type NestedBoolFilter<$PrismaModel = never> = {
    equals?: boolean | BooleanFieldRefInput<$PrismaModel>
    not?: NestedBoolFilter<$PrismaModel> | boolean
  }

  export type NestedDateTimeFilter<$PrismaModel = never> = {
    equals?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    in?: Date[] | string[] | ListDateTimeFieldRefInput<$PrismaModel>
    notIn?: Date[] | string[] | ListDateTimeFieldRefInput<$PrismaModel>
    lt?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    lte?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    gt?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    gte?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    not?: NestedDateTimeFilter<$PrismaModel> | Date | string
  }

  export type NestedStringWithAggregatesFilter<$PrismaModel = never> = {
    equals?: string | StringFieldRefInput<$PrismaModel>
    in?: string[] | ListStringFieldRefInput<$PrismaModel>
    notIn?: string[] | ListStringFieldRefInput<$PrismaModel>
    lt?: string | StringFieldRefInput<$PrismaModel>
    lte?: string | StringFieldRefInput<$PrismaModel>
    gt?: string | StringFieldRefInput<$PrismaModel>
    gte?: string | StringFieldRefInput<$PrismaModel>
    contains?: string | StringFieldRefInput<$PrismaModel>
    startsWith?: string | StringFieldRefInput<$PrismaModel>
    endsWith?: string | StringFieldRefInput<$PrismaModel>
    not?: NestedStringWithAggregatesFilter<$PrismaModel> | string
    _count?: NestedIntFilter<$PrismaModel>
    _min?: NestedStringFilter<$PrismaModel>
    _max?: NestedStringFilter<$PrismaModel>
  }

  export type NestedIntFilter<$PrismaModel = never> = {
    equals?: number | IntFieldRefInput<$PrismaModel>
    in?: number[] | ListIntFieldRefInput<$PrismaModel>
    notIn?: number[] | ListIntFieldRefInput<$PrismaModel>
    lt?: number | IntFieldRefInput<$PrismaModel>
    lte?: number | IntFieldRefInput<$PrismaModel>
    gt?: number | IntFieldRefInput<$PrismaModel>
    gte?: number | IntFieldRefInput<$PrismaModel>
    not?: NestedIntFilter<$PrismaModel> | number
  }

  export type NestedStringNullableWithAggregatesFilter<$PrismaModel = never> = {
    equals?: string | StringFieldRefInput<$PrismaModel> | null
    in?: string[] | ListStringFieldRefInput<$PrismaModel> | null
    notIn?: string[] | ListStringFieldRefInput<$PrismaModel> | null
    lt?: string | StringFieldRefInput<$PrismaModel>
    lte?: string | StringFieldRefInput<$PrismaModel>
    gt?: string | StringFieldRefInput<$PrismaModel>
    gte?: string | StringFieldRefInput<$PrismaModel>
    contains?: string | StringFieldRefInput<$PrismaModel>
    startsWith?: string | StringFieldRefInput<$PrismaModel>
    endsWith?: string | StringFieldRefInput<$PrismaModel>
    not?: NestedStringNullableWithAggregatesFilter<$PrismaModel> | string | null
    _count?: NestedIntNullableFilter<$PrismaModel>
    _min?: NestedStringNullableFilter<$PrismaModel>
    _max?: NestedStringNullableFilter<$PrismaModel>
  }

  export type NestedIntNullableFilter<$PrismaModel = never> = {
    equals?: number | IntFieldRefInput<$PrismaModel> | null
    in?: number[] | ListIntFieldRefInput<$PrismaModel> | null
    notIn?: number[] | ListIntFieldRefInput<$PrismaModel> | null
    lt?: number | IntFieldRefInput<$PrismaModel>
    lte?: number | IntFieldRefInput<$PrismaModel>
    gt?: number | IntFieldRefInput<$PrismaModel>
    gte?: number | IntFieldRefInput<$PrismaModel>
    not?: NestedIntNullableFilter<$PrismaModel> | number | null
  }

  export type NestedDateTimeNullableWithAggregatesFilter<$PrismaModel = never> = {
    equals?: Date | string | DateTimeFieldRefInput<$PrismaModel> | null
    in?: Date[] | string[] | ListDateTimeFieldRefInput<$PrismaModel> | null
    notIn?: Date[] | string[] | ListDateTimeFieldRefInput<$PrismaModel> | null
    lt?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    lte?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    gt?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    gte?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    not?: NestedDateTimeNullableWithAggregatesFilter<$PrismaModel> | Date | string | null
    _count?: NestedIntNullableFilter<$PrismaModel>
    _min?: NestedDateTimeNullableFilter<$PrismaModel>
    _max?: NestedDateTimeNullableFilter<$PrismaModel>
  }

  export type NestedBoolWithAggregatesFilter<$PrismaModel = never> = {
    equals?: boolean | BooleanFieldRefInput<$PrismaModel>
    not?: NestedBoolWithAggregatesFilter<$PrismaModel> | boolean
    _count?: NestedIntFilter<$PrismaModel>
    _min?: NestedBoolFilter<$PrismaModel>
    _max?: NestedBoolFilter<$PrismaModel>
  }
  export type NestedJsonNullableFilter<$PrismaModel = never> = 
    | PatchUndefined<
        Either<Required<NestedJsonNullableFilterBase<$PrismaModel>>, Exclude<keyof Required<NestedJsonNullableFilterBase<$PrismaModel>>, 'path'>>,
        Required<NestedJsonNullableFilterBase<$PrismaModel>>
      >
    | OptionalFlat<Omit<Required<NestedJsonNullableFilterBase<$PrismaModel>>, 'path'>>

  export type NestedJsonNullableFilterBase<$PrismaModel = never> = {
    equals?: InputJsonValue | JsonFieldRefInput<$PrismaModel> | JsonNullValueFilter
    path?: string[]
    string_contains?: string | StringFieldRefInput<$PrismaModel>
    string_starts_with?: string | StringFieldRefInput<$PrismaModel>
    string_ends_with?: string | StringFieldRefInput<$PrismaModel>
    array_contains?: InputJsonValue | JsonFieldRefInput<$PrismaModel> | null
    array_starts_with?: InputJsonValue | JsonFieldRefInput<$PrismaModel> | null
    array_ends_with?: InputJsonValue | JsonFieldRefInput<$PrismaModel> | null
    lt?: InputJsonValue | JsonFieldRefInput<$PrismaModel>
    lte?: InputJsonValue | JsonFieldRefInput<$PrismaModel>
    gt?: InputJsonValue | JsonFieldRefInput<$PrismaModel>
    gte?: InputJsonValue | JsonFieldRefInput<$PrismaModel>
    not?: InputJsonValue | JsonFieldRefInput<$PrismaModel> | JsonNullValueFilter
  }

  export type NestedDateTimeWithAggregatesFilter<$PrismaModel = never> = {
    equals?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    in?: Date[] | string[] | ListDateTimeFieldRefInput<$PrismaModel>
    notIn?: Date[] | string[] | ListDateTimeFieldRefInput<$PrismaModel>
    lt?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    lte?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    gt?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    gte?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    not?: NestedDateTimeWithAggregatesFilter<$PrismaModel> | Date | string
    _count?: NestedIntFilter<$PrismaModel>
    _min?: NestedDateTimeFilter<$PrismaModel>
    _max?: NestedDateTimeFilter<$PrismaModel>
  }

  export type NestedIntWithAggregatesFilter<$PrismaModel = never> = {
    equals?: number | IntFieldRefInput<$PrismaModel>
    in?: number[] | ListIntFieldRefInput<$PrismaModel>
    notIn?: number[] | ListIntFieldRefInput<$PrismaModel>
    lt?: number | IntFieldRefInput<$PrismaModel>
    lte?: number | IntFieldRefInput<$PrismaModel>
    gt?: number | IntFieldRefInput<$PrismaModel>
    gte?: number | IntFieldRefInput<$PrismaModel>
    not?: NestedIntWithAggregatesFilter<$PrismaModel> | number
    _count?: NestedIntFilter<$PrismaModel>
    _avg?: NestedFloatFilter<$PrismaModel>
    _sum?: NestedIntFilter<$PrismaModel>
    _min?: NestedIntFilter<$PrismaModel>
    _max?: NestedIntFilter<$PrismaModel>
  }

  export type NestedFloatFilter<$PrismaModel = never> = {
    equals?: number | FloatFieldRefInput<$PrismaModel>
    in?: number[] | ListFloatFieldRefInput<$PrismaModel>
    notIn?: number[] | ListFloatFieldRefInput<$PrismaModel>
    lt?: number | FloatFieldRefInput<$PrismaModel>
    lte?: number | FloatFieldRefInput<$PrismaModel>
    gt?: number | FloatFieldRefInput<$PrismaModel>
    gte?: number | FloatFieldRefInput<$PrismaModel>
    not?: NestedFloatFilter<$PrismaModel> | number
  }
  export type NestedJsonFilter<$PrismaModel = never> = 
    | PatchUndefined<
        Either<Required<NestedJsonFilterBase<$PrismaModel>>, Exclude<keyof Required<NestedJsonFilterBase<$PrismaModel>>, 'path'>>,
        Required<NestedJsonFilterBase<$PrismaModel>>
      >
    | OptionalFlat<Omit<Required<NestedJsonFilterBase<$PrismaModel>>, 'path'>>

  export type NestedJsonFilterBase<$PrismaModel = never> = {
    equals?: InputJsonValue | JsonFieldRefInput<$PrismaModel> | JsonNullValueFilter
    path?: string[]
    string_contains?: string | StringFieldRefInput<$PrismaModel>
    string_starts_with?: string | StringFieldRefInput<$PrismaModel>
    string_ends_with?: string | StringFieldRefInput<$PrismaModel>
    array_contains?: InputJsonValue | JsonFieldRefInput<$PrismaModel> | null
    array_starts_with?: InputJsonValue | JsonFieldRefInput<$PrismaModel> | null
    array_ends_with?: InputJsonValue | JsonFieldRefInput<$PrismaModel> | null
    lt?: InputJsonValue | JsonFieldRefInput<$PrismaModel>
    lte?: InputJsonValue | JsonFieldRefInput<$PrismaModel>
    gt?: InputJsonValue | JsonFieldRefInput<$PrismaModel>
    gte?: InputJsonValue | JsonFieldRefInput<$PrismaModel>
    not?: InputJsonValue | JsonFieldRefInput<$PrismaModel> | JsonNullValueFilter
  }

  export type PublishJobCreateWithoutConnectionInput = {
    id?: string
    clientId: string
    contentItemId: string
    platform: string
    status?: string
    scheduledFor?: Date | string | null
    publishedAt?: Date | string | null
    platformPostId?: string | null
    platformPostUrl?: string | null
    error?: string | null
    retryCount?: number
    createdAt?: Date | string
    updatedAt?: Date | string
  }

  export type PublishJobUncheckedCreateWithoutConnectionInput = {
    id?: string
    clientId: string
    contentItemId: string
    platform: string
    status?: string
    scheduledFor?: Date | string | null
    publishedAt?: Date | string | null
    platformPostId?: string | null
    platformPostUrl?: string | null
    error?: string | null
    retryCount?: number
    createdAt?: Date | string
    updatedAt?: Date | string
  }

  export type PublishJobCreateOrConnectWithoutConnectionInput = {
    where: PublishJobWhereUniqueInput
    create: XOR<PublishJobCreateWithoutConnectionInput, PublishJobUncheckedCreateWithoutConnectionInput>
  }

  export type PublishJobCreateManyConnectionInputEnvelope = {
    data: PublishJobCreateManyConnectionInput | PublishJobCreateManyConnectionInput[]
    skipDuplicates?: boolean
  }

  export type AdCampaignCreateWithoutConnectionInput = {
    id?: string
    clientId: string
    platform: string
    platformCampaignId?: string | null
    name: string
    objective: string
    status?: string
    budget: JsonNullValueInput | InputJsonValue
    targeting: JsonNullValueInput | InputJsonValue
    schedule?: NullableJsonNullValueInput | InputJsonValue
    platformData?: NullableJsonNullValueInput | InputJsonValue
    createdAt?: Date | string
    updatedAt?: Date | string
    adSets?: AdSetCreateNestedManyWithoutCampaignInput
  }

  export type AdCampaignUncheckedCreateWithoutConnectionInput = {
    id?: string
    clientId: string
    platform: string
    platformCampaignId?: string | null
    name: string
    objective: string
    status?: string
    budget: JsonNullValueInput | InputJsonValue
    targeting: JsonNullValueInput | InputJsonValue
    schedule?: NullableJsonNullValueInput | InputJsonValue
    platformData?: NullableJsonNullValueInput | InputJsonValue
    createdAt?: Date | string
    updatedAt?: Date | string
    adSets?: AdSetUncheckedCreateNestedManyWithoutCampaignInput
  }

  export type AdCampaignCreateOrConnectWithoutConnectionInput = {
    where: AdCampaignWhereUniqueInput
    create: XOR<AdCampaignCreateWithoutConnectionInput, AdCampaignUncheckedCreateWithoutConnectionInput>
  }

  export type AdCampaignCreateManyConnectionInputEnvelope = {
    data: AdCampaignCreateManyConnectionInput | AdCampaignCreateManyConnectionInput[]
    skipDuplicates?: boolean
  }

  export type PublishJobUpsertWithWhereUniqueWithoutConnectionInput = {
    where: PublishJobWhereUniqueInput
    update: XOR<PublishJobUpdateWithoutConnectionInput, PublishJobUncheckedUpdateWithoutConnectionInput>
    create: XOR<PublishJobCreateWithoutConnectionInput, PublishJobUncheckedCreateWithoutConnectionInput>
  }

  export type PublishJobUpdateWithWhereUniqueWithoutConnectionInput = {
    where: PublishJobWhereUniqueInput
    data: XOR<PublishJobUpdateWithoutConnectionInput, PublishJobUncheckedUpdateWithoutConnectionInput>
  }

  export type PublishJobUpdateManyWithWhereWithoutConnectionInput = {
    where: PublishJobScalarWhereInput
    data: XOR<PublishJobUpdateManyMutationInput, PublishJobUncheckedUpdateManyWithoutConnectionInput>
  }

  export type PublishJobScalarWhereInput = {
    AND?: PublishJobScalarWhereInput | PublishJobScalarWhereInput[]
    OR?: PublishJobScalarWhereInput[]
    NOT?: PublishJobScalarWhereInput | PublishJobScalarWhereInput[]
    id?: StringFilter<"PublishJob"> | string
    clientId?: StringFilter<"PublishJob"> | string
    connectionId?: StringFilter<"PublishJob"> | string
    contentItemId?: StringFilter<"PublishJob"> | string
    platform?: StringFilter<"PublishJob"> | string
    status?: StringFilter<"PublishJob"> | string
    scheduledFor?: DateTimeNullableFilter<"PublishJob"> | Date | string | null
    publishedAt?: DateTimeNullableFilter<"PublishJob"> | Date | string | null
    platformPostId?: StringNullableFilter<"PublishJob"> | string | null
    platformPostUrl?: StringNullableFilter<"PublishJob"> | string | null
    error?: StringNullableFilter<"PublishJob"> | string | null
    retryCount?: IntFilter<"PublishJob"> | number
    createdAt?: DateTimeFilter<"PublishJob"> | Date | string
    updatedAt?: DateTimeFilter<"PublishJob"> | Date | string
  }

  export type AdCampaignUpsertWithWhereUniqueWithoutConnectionInput = {
    where: AdCampaignWhereUniqueInput
    update: XOR<AdCampaignUpdateWithoutConnectionInput, AdCampaignUncheckedUpdateWithoutConnectionInput>
    create: XOR<AdCampaignCreateWithoutConnectionInput, AdCampaignUncheckedCreateWithoutConnectionInput>
  }

  export type AdCampaignUpdateWithWhereUniqueWithoutConnectionInput = {
    where: AdCampaignWhereUniqueInput
    data: XOR<AdCampaignUpdateWithoutConnectionInput, AdCampaignUncheckedUpdateWithoutConnectionInput>
  }

  export type AdCampaignUpdateManyWithWhereWithoutConnectionInput = {
    where: AdCampaignScalarWhereInput
    data: XOR<AdCampaignUpdateManyMutationInput, AdCampaignUncheckedUpdateManyWithoutConnectionInput>
  }

  export type AdCampaignScalarWhereInput = {
    AND?: AdCampaignScalarWhereInput | AdCampaignScalarWhereInput[]
    OR?: AdCampaignScalarWhereInput[]
    NOT?: AdCampaignScalarWhereInput | AdCampaignScalarWhereInput[]
    id?: StringFilter<"AdCampaign"> | string
    clientId?: StringFilter<"AdCampaign"> | string
    connectionId?: StringFilter<"AdCampaign"> | string
    platform?: StringFilter<"AdCampaign"> | string
    platformCampaignId?: StringNullableFilter<"AdCampaign"> | string | null
    name?: StringFilter<"AdCampaign"> | string
    objective?: StringFilter<"AdCampaign"> | string
    status?: StringFilter<"AdCampaign"> | string
    budget?: JsonFilter<"AdCampaign">
    targeting?: JsonFilter<"AdCampaign">
    schedule?: JsonNullableFilter<"AdCampaign">
    platformData?: JsonNullableFilter<"AdCampaign">
    createdAt?: DateTimeFilter<"AdCampaign"> | Date | string
    updatedAt?: DateTimeFilter<"AdCampaign"> | Date | string
  }

  export type PlatformConnectionCreateWithoutPublishJobsInput = {
    id?: string
    clientId: string
    agencyId: string
    platform: string
    accountName: string
    accountHandle: string
    platformUserId: string
    accessToken: string
    refreshToken?: string | null
    tokenExpiresAt?: Date | string | null
    scopes?: PlatformConnectionCreatescopesInput | string[]
    isActive?: boolean
    metadata?: NullableJsonNullValueInput | InputJsonValue
    createdAt?: Date | string
    updatedAt?: Date | string
    adCampaigns?: AdCampaignCreateNestedManyWithoutConnectionInput
  }

  export type PlatformConnectionUncheckedCreateWithoutPublishJobsInput = {
    id?: string
    clientId: string
    agencyId: string
    platform: string
    accountName: string
    accountHandle: string
    platformUserId: string
    accessToken: string
    refreshToken?: string | null
    tokenExpiresAt?: Date | string | null
    scopes?: PlatformConnectionCreatescopesInput | string[]
    isActive?: boolean
    metadata?: NullableJsonNullValueInput | InputJsonValue
    createdAt?: Date | string
    updatedAt?: Date | string
    adCampaigns?: AdCampaignUncheckedCreateNestedManyWithoutConnectionInput
  }

  export type PlatformConnectionCreateOrConnectWithoutPublishJobsInput = {
    where: PlatformConnectionWhereUniqueInput
    create: XOR<PlatformConnectionCreateWithoutPublishJobsInput, PlatformConnectionUncheckedCreateWithoutPublishJobsInput>
  }

  export type PlatformConnectionUpsertWithoutPublishJobsInput = {
    update: XOR<PlatformConnectionUpdateWithoutPublishJobsInput, PlatformConnectionUncheckedUpdateWithoutPublishJobsInput>
    create: XOR<PlatformConnectionCreateWithoutPublishJobsInput, PlatformConnectionUncheckedCreateWithoutPublishJobsInput>
    where?: PlatformConnectionWhereInput
  }

  export type PlatformConnectionUpdateToOneWithWhereWithoutPublishJobsInput = {
    where?: PlatformConnectionWhereInput
    data: XOR<PlatformConnectionUpdateWithoutPublishJobsInput, PlatformConnectionUncheckedUpdateWithoutPublishJobsInput>
  }

  export type PlatformConnectionUpdateWithoutPublishJobsInput = {
    id?: StringFieldUpdateOperationsInput | string
    clientId?: StringFieldUpdateOperationsInput | string
    agencyId?: StringFieldUpdateOperationsInput | string
    platform?: StringFieldUpdateOperationsInput | string
    accountName?: StringFieldUpdateOperationsInput | string
    accountHandle?: StringFieldUpdateOperationsInput | string
    platformUserId?: StringFieldUpdateOperationsInput | string
    accessToken?: StringFieldUpdateOperationsInput | string
    refreshToken?: NullableStringFieldUpdateOperationsInput | string | null
    tokenExpiresAt?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
    scopes?: PlatformConnectionUpdatescopesInput | string[]
    isActive?: BoolFieldUpdateOperationsInput | boolean
    metadata?: NullableJsonNullValueInput | InputJsonValue
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
    adCampaigns?: AdCampaignUpdateManyWithoutConnectionNestedInput
  }

  export type PlatformConnectionUncheckedUpdateWithoutPublishJobsInput = {
    id?: StringFieldUpdateOperationsInput | string
    clientId?: StringFieldUpdateOperationsInput | string
    agencyId?: StringFieldUpdateOperationsInput | string
    platform?: StringFieldUpdateOperationsInput | string
    accountName?: StringFieldUpdateOperationsInput | string
    accountHandle?: StringFieldUpdateOperationsInput | string
    platformUserId?: StringFieldUpdateOperationsInput | string
    accessToken?: StringFieldUpdateOperationsInput | string
    refreshToken?: NullableStringFieldUpdateOperationsInput | string | null
    tokenExpiresAt?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
    scopes?: PlatformConnectionUpdatescopesInput | string[]
    isActive?: BoolFieldUpdateOperationsInput | boolean
    metadata?: NullableJsonNullValueInput | InputJsonValue
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
    adCampaigns?: AdCampaignUncheckedUpdateManyWithoutConnectionNestedInput
  }

  export type PlatformConnectionCreateWithoutAdCampaignsInput = {
    id?: string
    clientId: string
    agencyId: string
    platform: string
    accountName: string
    accountHandle: string
    platformUserId: string
    accessToken: string
    refreshToken?: string | null
    tokenExpiresAt?: Date | string | null
    scopes?: PlatformConnectionCreatescopesInput | string[]
    isActive?: boolean
    metadata?: NullableJsonNullValueInput | InputJsonValue
    createdAt?: Date | string
    updatedAt?: Date | string
    publishJobs?: PublishJobCreateNestedManyWithoutConnectionInput
  }

  export type PlatformConnectionUncheckedCreateWithoutAdCampaignsInput = {
    id?: string
    clientId: string
    agencyId: string
    platform: string
    accountName: string
    accountHandle: string
    platformUserId: string
    accessToken: string
    refreshToken?: string | null
    tokenExpiresAt?: Date | string | null
    scopes?: PlatformConnectionCreatescopesInput | string[]
    isActive?: boolean
    metadata?: NullableJsonNullValueInput | InputJsonValue
    createdAt?: Date | string
    updatedAt?: Date | string
    publishJobs?: PublishJobUncheckedCreateNestedManyWithoutConnectionInput
  }

  export type PlatformConnectionCreateOrConnectWithoutAdCampaignsInput = {
    where: PlatformConnectionWhereUniqueInput
    create: XOR<PlatformConnectionCreateWithoutAdCampaignsInput, PlatformConnectionUncheckedCreateWithoutAdCampaignsInput>
  }

  export type AdSetCreateWithoutCampaignInput = {
    id?: string
    name: string
    platformAdSetId?: string | null
    budget?: NullableJsonNullValueInput | InputJsonValue
    targeting?: NullableJsonNullValueInput | InputJsonValue
    status?: string
    createdAt?: Date | string
    updatedAt?: Date | string
    ads?: AdCreateNestedManyWithoutAdSetInput
  }

  export type AdSetUncheckedCreateWithoutCampaignInput = {
    id?: string
    name: string
    platformAdSetId?: string | null
    budget?: NullableJsonNullValueInput | InputJsonValue
    targeting?: NullableJsonNullValueInput | InputJsonValue
    status?: string
    createdAt?: Date | string
    updatedAt?: Date | string
    ads?: AdUncheckedCreateNestedManyWithoutAdSetInput
  }

  export type AdSetCreateOrConnectWithoutCampaignInput = {
    where: AdSetWhereUniqueInput
    create: XOR<AdSetCreateWithoutCampaignInput, AdSetUncheckedCreateWithoutCampaignInput>
  }

  export type AdSetCreateManyCampaignInputEnvelope = {
    data: AdSetCreateManyCampaignInput | AdSetCreateManyCampaignInput[]
    skipDuplicates?: boolean
  }

  export type PlatformConnectionUpsertWithoutAdCampaignsInput = {
    update: XOR<PlatformConnectionUpdateWithoutAdCampaignsInput, PlatformConnectionUncheckedUpdateWithoutAdCampaignsInput>
    create: XOR<PlatformConnectionCreateWithoutAdCampaignsInput, PlatformConnectionUncheckedCreateWithoutAdCampaignsInput>
    where?: PlatformConnectionWhereInput
  }

  export type PlatformConnectionUpdateToOneWithWhereWithoutAdCampaignsInput = {
    where?: PlatformConnectionWhereInput
    data: XOR<PlatformConnectionUpdateWithoutAdCampaignsInput, PlatformConnectionUncheckedUpdateWithoutAdCampaignsInput>
  }

  export type PlatformConnectionUpdateWithoutAdCampaignsInput = {
    id?: StringFieldUpdateOperationsInput | string
    clientId?: StringFieldUpdateOperationsInput | string
    agencyId?: StringFieldUpdateOperationsInput | string
    platform?: StringFieldUpdateOperationsInput | string
    accountName?: StringFieldUpdateOperationsInput | string
    accountHandle?: StringFieldUpdateOperationsInput | string
    platformUserId?: StringFieldUpdateOperationsInput | string
    accessToken?: StringFieldUpdateOperationsInput | string
    refreshToken?: NullableStringFieldUpdateOperationsInput | string | null
    tokenExpiresAt?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
    scopes?: PlatformConnectionUpdatescopesInput | string[]
    isActive?: BoolFieldUpdateOperationsInput | boolean
    metadata?: NullableJsonNullValueInput | InputJsonValue
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
    publishJobs?: PublishJobUpdateManyWithoutConnectionNestedInput
  }

  export type PlatformConnectionUncheckedUpdateWithoutAdCampaignsInput = {
    id?: StringFieldUpdateOperationsInput | string
    clientId?: StringFieldUpdateOperationsInput | string
    agencyId?: StringFieldUpdateOperationsInput | string
    platform?: StringFieldUpdateOperationsInput | string
    accountName?: StringFieldUpdateOperationsInput | string
    accountHandle?: StringFieldUpdateOperationsInput | string
    platformUserId?: StringFieldUpdateOperationsInput | string
    accessToken?: StringFieldUpdateOperationsInput | string
    refreshToken?: NullableStringFieldUpdateOperationsInput | string | null
    tokenExpiresAt?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
    scopes?: PlatformConnectionUpdatescopesInput | string[]
    isActive?: BoolFieldUpdateOperationsInput | boolean
    metadata?: NullableJsonNullValueInput | InputJsonValue
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
    publishJobs?: PublishJobUncheckedUpdateManyWithoutConnectionNestedInput
  }

  export type AdSetUpsertWithWhereUniqueWithoutCampaignInput = {
    where: AdSetWhereUniqueInput
    update: XOR<AdSetUpdateWithoutCampaignInput, AdSetUncheckedUpdateWithoutCampaignInput>
    create: XOR<AdSetCreateWithoutCampaignInput, AdSetUncheckedCreateWithoutCampaignInput>
  }

  export type AdSetUpdateWithWhereUniqueWithoutCampaignInput = {
    where: AdSetWhereUniqueInput
    data: XOR<AdSetUpdateWithoutCampaignInput, AdSetUncheckedUpdateWithoutCampaignInput>
  }

  export type AdSetUpdateManyWithWhereWithoutCampaignInput = {
    where: AdSetScalarWhereInput
    data: XOR<AdSetUpdateManyMutationInput, AdSetUncheckedUpdateManyWithoutCampaignInput>
  }

  export type AdSetScalarWhereInput = {
    AND?: AdSetScalarWhereInput | AdSetScalarWhereInput[]
    OR?: AdSetScalarWhereInput[]
    NOT?: AdSetScalarWhereInput | AdSetScalarWhereInput[]
    id?: StringFilter<"AdSet"> | string
    campaignId?: StringFilter<"AdSet"> | string
    name?: StringFilter<"AdSet"> | string
    platformAdSetId?: StringNullableFilter<"AdSet"> | string | null
    budget?: JsonNullableFilter<"AdSet">
    targeting?: JsonNullableFilter<"AdSet">
    status?: StringFilter<"AdSet"> | string
    createdAt?: DateTimeFilter<"AdSet"> | Date | string
    updatedAt?: DateTimeFilter<"AdSet"> | Date | string
  }

  export type AdCampaignCreateWithoutAdSetsInput = {
    id?: string
    clientId: string
    platform: string
    platformCampaignId?: string | null
    name: string
    objective: string
    status?: string
    budget: JsonNullValueInput | InputJsonValue
    targeting: JsonNullValueInput | InputJsonValue
    schedule?: NullableJsonNullValueInput | InputJsonValue
    platformData?: NullableJsonNullValueInput | InputJsonValue
    createdAt?: Date | string
    updatedAt?: Date | string
    connection: PlatformConnectionCreateNestedOneWithoutAdCampaignsInput
  }

  export type AdCampaignUncheckedCreateWithoutAdSetsInput = {
    id?: string
    clientId: string
    connectionId: string
    platform: string
    platformCampaignId?: string | null
    name: string
    objective: string
    status?: string
    budget: JsonNullValueInput | InputJsonValue
    targeting: JsonNullValueInput | InputJsonValue
    schedule?: NullableJsonNullValueInput | InputJsonValue
    platformData?: NullableJsonNullValueInput | InputJsonValue
    createdAt?: Date | string
    updatedAt?: Date | string
  }

  export type AdCampaignCreateOrConnectWithoutAdSetsInput = {
    where: AdCampaignWhereUniqueInput
    create: XOR<AdCampaignCreateWithoutAdSetsInput, AdCampaignUncheckedCreateWithoutAdSetsInput>
  }

  export type AdCreateWithoutAdSetInput = {
    id?: string
    platformAdId?: string | null
    creativeId?: string | null
    headline?: string | null
    body?: string | null
    cta?: string | null
    destinationUrl?: string | null
    status?: string
    metrics?: NullableJsonNullValueInput | InputJsonValue
    createdAt?: Date | string
    updatedAt?: Date | string
  }

  export type AdUncheckedCreateWithoutAdSetInput = {
    id?: string
    platformAdId?: string | null
    creativeId?: string | null
    headline?: string | null
    body?: string | null
    cta?: string | null
    destinationUrl?: string | null
    status?: string
    metrics?: NullableJsonNullValueInput | InputJsonValue
    createdAt?: Date | string
    updatedAt?: Date | string
  }

  export type AdCreateOrConnectWithoutAdSetInput = {
    where: AdWhereUniqueInput
    create: XOR<AdCreateWithoutAdSetInput, AdUncheckedCreateWithoutAdSetInput>
  }

  export type AdCreateManyAdSetInputEnvelope = {
    data: AdCreateManyAdSetInput | AdCreateManyAdSetInput[]
    skipDuplicates?: boolean
  }

  export type AdCampaignUpsertWithoutAdSetsInput = {
    update: XOR<AdCampaignUpdateWithoutAdSetsInput, AdCampaignUncheckedUpdateWithoutAdSetsInput>
    create: XOR<AdCampaignCreateWithoutAdSetsInput, AdCampaignUncheckedCreateWithoutAdSetsInput>
    where?: AdCampaignWhereInput
  }

  export type AdCampaignUpdateToOneWithWhereWithoutAdSetsInput = {
    where?: AdCampaignWhereInput
    data: XOR<AdCampaignUpdateWithoutAdSetsInput, AdCampaignUncheckedUpdateWithoutAdSetsInput>
  }

  export type AdCampaignUpdateWithoutAdSetsInput = {
    id?: StringFieldUpdateOperationsInput | string
    clientId?: StringFieldUpdateOperationsInput | string
    platform?: StringFieldUpdateOperationsInput | string
    platformCampaignId?: NullableStringFieldUpdateOperationsInput | string | null
    name?: StringFieldUpdateOperationsInput | string
    objective?: StringFieldUpdateOperationsInput | string
    status?: StringFieldUpdateOperationsInput | string
    budget?: JsonNullValueInput | InputJsonValue
    targeting?: JsonNullValueInput | InputJsonValue
    schedule?: NullableJsonNullValueInput | InputJsonValue
    platformData?: NullableJsonNullValueInput | InputJsonValue
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
    connection?: PlatformConnectionUpdateOneRequiredWithoutAdCampaignsNestedInput
  }

  export type AdCampaignUncheckedUpdateWithoutAdSetsInput = {
    id?: StringFieldUpdateOperationsInput | string
    clientId?: StringFieldUpdateOperationsInput | string
    connectionId?: StringFieldUpdateOperationsInput | string
    platform?: StringFieldUpdateOperationsInput | string
    platformCampaignId?: NullableStringFieldUpdateOperationsInput | string | null
    name?: StringFieldUpdateOperationsInput | string
    objective?: StringFieldUpdateOperationsInput | string
    status?: StringFieldUpdateOperationsInput | string
    budget?: JsonNullValueInput | InputJsonValue
    targeting?: JsonNullValueInput | InputJsonValue
    schedule?: NullableJsonNullValueInput | InputJsonValue
    platformData?: NullableJsonNullValueInput | InputJsonValue
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type AdUpsertWithWhereUniqueWithoutAdSetInput = {
    where: AdWhereUniqueInput
    update: XOR<AdUpdateWithoutAdSetInput, AdUncheckedUpdateWithoutAdSetInput>
    create: XOR<AdCreateWithoutAdSetInput, AdUncheckedCreateWithoutAdSetInput>
  }

  export type AdUpdateWithWhereUniqueWithoutAdSetInput = {
    where: AdWhereUniqueInput
    data: XOR<AdUpdateWithoutAdSetInput, AdUncheckedUpdateWithoutAdSetInput>
  }

  export type AdUpdateManyWithWhereWithoutAdSetInput = {
    where: AdScalarWhereInput
    data: XOR<AdUpdateManyMutationInput, AdUncheckedUpdateManyWithoutAdSetInput>
  }

  export type AdScalarWhereInput = {
    AND?: AdScalarWhereInput | AdScalarWhereInput[]
    OR?: AdScalarWhereInput[]
    NOT?: AdScalarWhereInput | AdScalarWhereInput[]
    id?: StringFilter<"Ad"> | string
    adSetId?: StringFilter<"Ad"> | string
    platformAdId?: StringNullableFilter<"Ad"> | string | null
    creativeId?: StringNullableFilter<"Ad"> | string | null
    headline?: StringNullableFilter<"Ad"> | string | null
    body?: StringNullableFilter<"Ad"> | string | null
    cta?: StringNullableFilter<"Ad"> | string | null
    destinationUrl?: StringNullableFilter<"Ad"> | string | null
    status?: StringFilter<"Ad"> | string
    metrics?: JsonNullableFilter<"Ad">
    createdAt?: DateTimeFilter<"Ad"> | Date | string
    updatedAt?: DateTimeFilter<"Ad"> | Date | string
  }

  export type AdSetCreateWithoutAdsInput = {
    id?: string
    name: string
    platformAdSetId?: string | null
    budget?: NullableJsonNullValueInput | InputJsonValue
    targeting?: NullableJsonNullValueInput | InputJsonValue
    status?: string
    createdAt?: Date | string
    updatedAt?: Date | string
    campaign: AdCampaignCreateNestedOneWithoutAdSetsInput
  }

  export type AdSetUncheckedCreateWithoutAdsInput = {
    id?: string
    campaignId: string
    name: string
    platformAdSetId?: string | null
    budget?: NullableJsonNullValueInput | InputJsonValue
    targeting?: NullableJsonNullValueInput | InputJsonValue
    status?: string
    createdAt?: Date | string
    updatedAt?: Date | string
  }

  export type AdSetCreateOrConnectWithoutAdsInput = {
    where: AdSetWhereUniqueInput
    create: XOR<AdSetCreateWithoutAdsInput, AdSetUncheckedCreateWithoutAdsInput>
  }

  export type AdSetUpsertWithoutAdsInput = {
    update: XOR<AdSetUpdateWithoutAdsInput, AdSetUncheckedUpdateWithoutAdsInput>
    create: XOR<AdSetCreateWithoutAdsInput, AdSetUncheckedCreateWithoutAdsInput>
    where?: AdSetWhereInput
  }

  export type AdSetUpdateToOneWithWhereWithoutAdsInput = {
    where?: AdSetWhereInput
    data: XOR<AdSetUpdateWithoutAdsInput, AdSetUncheckedUpdateWithoutAdsInput>
  }

  export type AdSetUpdateWithoutAdsInput = {
    id?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    platformAdSetId?: NullableStringFieldUpdateOperationsInput | string | null
    budget?: NullableJsonNullValueInput | InputJsonValue
    targeting?: NullableJsonNullValueInput | InputJsonValue
    status?: StringFieldUpdateOperationsInput | string
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
    campaign?: AdCampaignUpdateOneRequiredWithoutAdSetsNestedInput
  }

  export type AdSetUncheckedUpdateWithoutAdsInput = {
    id?: StringFieldUpdateOperationsInput | string
    campaignId?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    platformAdSetId?: NullableStringFieldUpdateOperationsInput | string | null
    budget?: NullableJsonNullValueInput | InputJsonValue
    targeting?: NullableJsonNullValueInput | InputJsonValue
    status?: StringFieldUpdateOperationsInput | string
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type PublishJobCreateManyConnectionInput = {
    id?: string
    clientId: string
    contentItemId: string
    platform: string
    status?: string
    scheduledFor?: Date | string | null
    publishedAt?: Date | string | null
    platformPostId?: string | null
    platformPostUrl?: string | null
    error?: string | null
    retryCount?: number
    createdAt?: Date | string
    updatedAt?: Date | string
  }

  export type AdCampaignCreateManyConnectionInput = {
    id?: string
    clientId: string
    platform: string
    platformCampaignId?: string | null
    name: string
    objective: string
    status?: string
    budget: JsonNullValueInput | InputJsonValue
    targeting: JsonNullValueInput | InputJsonValue
    schedule?: NullableJsonNullValueInput | InputJsonValue
    platformData?: NullableJsonNullValueInput | InputJsonValue
    createdAt?: Date | string
    updatedAt?: Date | string
  }

  export type PublishJobUpdateWithoutConnectionInput = {
    id?: StringFieldUpdateOperationsInput | string
    clientId?: StringFieldUpdateOperationsInput | string
    contentItemId?: StringFieldUpdateOperationsInput | string
    platform?: StringFieldUpdateOperationsInput | string
    status?: StringFieldUpdateOperationsInput | string
    scheduledFor?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
    publishedAt?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
    platformPostId?: NullableStringFieldUpdateOperationsInput | string | null
    platformPostUrl?: NullableStringFieldUpdateOperationsInput | string | null
    error?: NullableStringFieldUpdateOperationsInput | string | null
    retryCount?: IntFieldUpdateOperationsInput | number
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type PublishJobUncheckedUpdateWithoutConnectionInput = {
    id?: StringFieldUpdateOperationsInput | string
    clientId?: StringFieldUpdateOperationsInput | string
    contentItemId?: StringFieldUpdateOperationsInput | string
    platform?: StringFieldUpdateOperationsInput | string
    status?: StringFieldUpdateOperationsInput | string
    scheduledFor?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
    publishedAt?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
    platformPostId?: NullableStringFieldUpdateOperationsInput | string | null
    platformPostUrl?: NullableStringFieldUpdateOperationsInput | string | null
    error?: NullableStringFieldUpdateOperationsInput | string | null
    retryCount?: IntFieldUpdateOperationsInput | number
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type PublishJobUncheckedUpdateManyWithoutConnectionInput = {
    id?: StringFieldUpdateOperationsInput | string
    clientId?: StringFieldUpdateOperationsInput | string
    contentItemId?: StringFieldUpdateOperationsInput | string
    platform?: StringFieldUpdateOperationsInput | string
    status?: StringFieldUpdateOperationsInput | string
    scheduledFor?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
    publishedAt?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
    platformPostId?: NullableStringFieldUpdateOperationsInput | string | null
    platformPostUrl?: NullableStringFieldUpdateOperationsInput | string | null
    error?: NullableStringFieldUpdateOperationsInput | string | null
    retryCount?: IntFieldUpdateOperationsInput | number
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type AdCampaignUpdateWithoutConnectionInput = {
    id?: StringFieldUpdateOperationsInput | string
    clientId?: StringFieldUpdateOperationsInput | string
    platform?: StringFieldUpdateOperationsInput | string
    platformCampaignId?: NullableStringFieldUpdateOperationsInput | string | null
    name?: StringFieldUpdateOperationsInput | string
    objective?: StringFieldUpdateOperationsInput | string
    status?: StringFieldUpdateOperationsInput | string
    budget?: JsonNullValueInput | InputJsonValue
    targeting?: JsonNullValueInput | InputJsonValue
    schedule?: NullableJsonNullValueInput | InputJsonValue
    platformData?: NullableJsonNullValueInput | InputJsonValue
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
    adSets?: AdSetUpdateManyWithoutCampaignNestedInput
  }

  export type AdCampaignUncheckedUpdateWithoutConnectionInput = {
    id?: StringFieldUpdateOperationsInput | string
    clientId?: StringFieldUpdateOperationsInput | string
    platform?: StringFieldUpdateOperationsInput | string
    platformCampaignId?: NullableStringFieldUpdateOperationsInput | string | null
    name?: StringFieldUpdateOperationsInput | string
    objective?: StringFieldUpdateOperationsInput | string
    status?: StringFieldUpdateOperationsInput | string
    budget?: JsonNullValueInput | InputJsonValue
    targeting?: JsonNullValueInput | InputJsonValue
    schedule?: NullableJsonNullValueInput | InputJsonValue
    platformData?: NullableJsonNullValueInput | InputJsonValue
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
    adSets?: AdSetUncheckedUpdateManyWithoutCampaignNestedInput
  }

  export type AdCampaignUncheckedUpdateManyWithoutConnectionInput = {
    id?: StringFieldUpdateOperationsInput | string
    clientId?: StringFieldUpdateOperationsInput | string
    platform?: StringFieldUpdateOperationsInput | string
    platformCampaignId?: NullableStringFieldUpdateOperationsInput | string | null
    name?: StringFieldUpdateOperationsInput | string
    objective?: StringFieldUpdateOperationsInput | string
    status?: StringFieldUpdateOperationsInput | string
    budget?: JsonNullValueInput | InputJsonValue
    targeting?: JsonNullValueInput | InputJsonValue
    schedule?: NullableJsonNullValueInput | InputJsonValue
    platformData?: NullableJsonNullValueInput | InputJsonValue
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type AdSetCreateManyCampaignInput = {
    id?: string
    name: string
    platformAdSetId?: string | null
    budget?: NullableJsonNullValueInput | InputJsonValue
    targeting?: NullableJsonNullValueInput | InputJsonValue
    status?: string
    createdAt?: Date | string
    updatedAt?: Date | string
  }

  export type AdSetUpdateWithoutCampaignInput = {
    id?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    platformAdSetId?: NullableStringFieldUpdateOperationsInput | string | null
    budget?: NullableJsonNullValueInput | InputJsonValue
    targeting?: NullableJsonNullValueInput | InputJsonValue
    status?: StringFieldUpdateOperationsInput | string
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
    ads?: AdUpdateManyWithoutAdSetNestedInput
  }

  export type AdSetUncheckedUpdateWithoutCampaignInput = {
    id?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    platformAdSetId?: NullableStringFieldUpdateOperationsInput | string | null
    budget?: NullableJsonNullValueInput | InputJsonValue
    targeting?: NullableJsonNullValueInput | InputJsonValue
    status?: StringFieldUpdateOperationsInput | string
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
    ads?: AdUncheckedUpdateManyWithoutAdSetNestedInput
  }

  export type AdSetUncheckedUpdateManyWithoutCampaignInput = {
    id?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    platformAdSetId?: NullableStringFieldUpdateOperationsInput | string | null
    budget?: NullableJsonNullValueInput | InputJsonValue
    targeting?: NullableJsonNullValueInput | InputJsonValue
    status?: StringFieldUpdateOperationsInput | string
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type AdCreateManyAdSetInput = {
    id?: string
    platformAdId?: string | null
    creativeId?: string | null
    headline?: string | null
    body?: string | null
    cta?: string | null
    destinationUrl?: string | null
    status?: string
    metrics?: NullableJsonNullValueInput | InputJsonValue
    createdAt?: Date | string
    updatedAt?: Date | string
  }

  export type AdUpdateWithoutAdSetInput = {
    id?: StringFieldUpdateOperationsInput | string
    platformAdId?: NullableStringFieldUpdateOperationsInput | string | null
    creativeId?: NullableStringFieldUpdateOperationsInput | string | null
    headline?: NullableStringFieldUpdateOperationsInput | string | null
    body?: NullableStringFieldUpdateOperationsInput | string | null
    cta?: NullableStringFieldUpdateOperationsInput | string | null
    destinationUrl?: NullableStringFieldUpdateOperationsInput | string | null
    status?: StringFieldUpdateOperationsInput | string
    metrics?: NullableJsonNullValueInput | InputJsonValue
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type AdUncheckedUpdateWithoutAdSetInput = {
    id?: StringFieldUpdateOperationsInput | string
    platformAdId?: NullableStringFieldUpdateOperationsInput | string | null
    creativeId?: NullableStringFieldUpdateOperationsInput | string | null
    headline?: NullableStringFieldUpdateOperationsInput | string | null
    body?: NullableStringFieldUpdateOperationsInput | string | null
    cta?: NullableStringFieldUpdateOperationsInput | string | null
    destinationUrl?: NullableStringFieldUpdateOperationsInput | string | null
    status?: StringFieldUpdateOperationsInput | string
    metrics?: NullableJsonNullValueInput | InputJsonValue
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type AdUncheckedUpdateManyWithoutAdSetInput = {
    id?: StringFieldUpdateOperationsInput | string
    platformAdId?: NullableStringFieldUpdateOperationsInput | string | null
    creativeId?: NullableStringFieldUpdateOperationsInput | string | null
    headline?: NullableStringFieldUpdateOperationsInput | string | null
    body?: NullableStringFieldUpdateOperationsInput | string | null
    cta?: NullableStringFieldUpdateOperationsInput | string | null
    destinationUrl?: NullableStringFieldUpdateOperationsInput | string | null
    status?: StringFieldUpdateOperationsInput | string
    metrics?: NullableJsonNullValueInput | InputJsonValue
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }



  /**
   * Aliases for legacy arg types
   */
    /**
     * @deprecated Use PlatformConnectionCountOutputTypeDefaultArgs instead
     */
    export type PlatformConnectionCountOutputTypeArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = PlatformConnectionCountOutputTypeDefaultArgs<ExtArgs>
    /**
     * @deprecated Use AdCampaignCountOutputTypeDefaultArgs instead
     */
    export type AdCampaignCountOutputTypeArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = AdCampaignCountOutputTypeDefaultArgs<ExtArgs>
    /**
     * @deprecated Use AdSetCountOutputTypeDefaultArgs instead
     */
    export type AdSetCountOutputTypeArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = AdSetCountOutputTypeDefaultArgs<ExtArgs>
    /**
     * @deprecated Use PlatformConnectionDefaultArgs instead
     */
    export type PlatformConnectionArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = PlatformConnectionDefaultArgs<ExtArgs>
    /**
     * @deprecated Use PublishJobDefaultArgs instead
     */
    export type PublishJobArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = PublishJobDefaultArgs<ExtArgs>
    /**
     * @deprecated Use TrendReportDefaultArgs instead
     */
    export type TrendReportArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = TrendReportDefaultArgs<ExtArgs>
    /**
     * @deprecated Use AdCampaignDefaultArgs instead
     */
    export type AdCampaignArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = AdCampaignDefaultArgs<ExtArgs>
    /**
     * @deprecated Use AdSetDefaultArgs instead
     */
    export type AdSetArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = AdSetDefaultArgs<ExtArgs>
    /**
     * @deprecated Use AdDefaultArgs instead
     */
    export type AdArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = AdDefaultArgs<ExtArgs>

  /**
   * Batch Payload for updateMany & deleteMany & createMany
   */

  export type BatchPayload = {
    count: number
  }

  /**
   * DMMF
   */
  export const dmmf: runtime.BaseDMMF
}