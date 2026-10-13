import { NodeIdSchema, HandleIdSchema } from '@flow/core'
import { Deferred, Effect, Fiber, Match, Stream } from 'effect'
import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  AppMessage,
  createProgramPublication,
  update,
  wrapGraphMessage,
} from './application.ts'
import { createPointerResource, Message } from './graph.ts'
import { setupPointer } from './node-threshold-fixture.ts'

describe('interaction policy resource and publication', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('selectNodesOnDrag capture failure stays silent before admitted semantic and lifecycle publication', async () => {
    const fixture = setupPointer(0)
    fixture.accept({
      ...fixture.model(),
      graph: { ...fixture.model().graph, selectNodesOnDrag: true },
    })
    const stream = fixture.acquire()
    fixture.node.captureFailure = 'false'
    fixture.begin()
    expect(fixture.model().graph.document.nodes[0]?.selected).toBeUndefined()
    fixture.node.captureFailure = undefined
    const input = fixture.collect(stream, 1)
    fixture.begin()
    const [message] = await input

    if (message === undefined) {
      throw new Error('Missing admitted input')
    }

    const result = fixture.process(message)
    expect(fixture.node.captured).toBeTruthy()
    expect(result?.model.graph.document.nodes[0]?.selected).toBeTruthy()
    const entered = Effect.runSync(Deferred.make<boolean>())
    const gate = Effect.runSync(Deferred.make<boolean>())
    const finished = Effect.runSync(Deferred.make<boolean>())
    const items: string[] = []
    const outputs = result?.outMessage ?? []

    const lane = createProgramPublication(
      createPointerResource(fixture.model().graph),
      (item) =>
        Effect.gen(function* emitPolicy() {
          if (items.length === 0) {
            yield* Deferred.succeed(entered, true)
            yield* Deferred.await(gate)
          }

          items.push(
            Match.value(item).pipe(
              Match.when(
                { kind: 'change' },
                (change) => change.change?.kind ?? 'lifecycle'
              ),
              Match.when({ kind: 'interaction' }, (event) =>
                event.events.map(({ name }) => name).join(',')
              ),
              Match.orElse((other) => other.kind)
            )
          )

          if (items.length === outputs.length) {
            yield* Deferred.succeed(finished, true)
          }

          return AppMessage.ChangePublished()
        })
    )

    lane.enqueue(outputs)
    const fiber = Effect.runFork(Stream.runDrain(lane.stream))
    await Effect.runPromise(Deferred.await(entered))
    fixture.accept({
      ...fixture.model(),
      graph: { ...fixture.model().graph, selectNodesOnDrag: false },
    })
    await Effect.runPromise(Deferred.succeed(gate, true))
    await Effect.runPromise(Deferred.await(finished))
    expect(items).toContain('selection-set')
    expect(items.indexOf('selection-set')).toBeLessThan(
      items.findIndex((item) => item.includes('onNodeDragStart'))
    )
    await Effect.runPromise(Fiber.interrupt(fiber))
    await fixture.dispose()
  })

  it.each([3, 4])(
    'panOnDrag synthetic button %s uses observed pane admission without capture',
    async (button) => {
      const fixture = setupPointer(0)
      fixture.accept({
        ...fixture.model(),
        graph: { ...fixture.model().graph, panOnDrag: [3, 4] },
      })
      const stream = fixture.acquire()
      const input = fixture.collect(stream, 1)
      fixture.resource.begin({
        button,
        pointerId: 1,
        clientX: 10,
        clientY: 20,
        target: fixture.canvas,
      })
      const [message] = await input
      expect(message?._tag).toBe('GestureDown')
      expect(message).toMatchObject({ button })

      if (message === undefined) {
        throw new Error('Missing pane input')
      }

      const result = fixture.process(message)
      expect(result?.model.graph.gestureSession?.kind).toBe('viewport-pan')
      expect(fixture.canvas.captured).toBeFalsy()
      await fixture.dispose()
    }
  )

  it('nodesConnectable uses reduction eligibility while detached connection delivery remains FIFO', async () => {
    const fixture = setupPointer(0)

    const current = {
      ...fixture.model(),
      graph: { ...fixture.model().graph, allowedConnectionTargets: ['target'] },
    }

    const started = update(
      current,
      wrapGraphMessage({
        message: Message.ActivateHandle({
          nodeId: NodeIdSchema.make('source'),
          handleId: HandleIdSchema.make('out'),
        }),
      })
    )

    const completed = update(
      started.model,
      wrapGraphMessage({
        message: Message.ActivateHandle({
          nodeId: NodeIdSchema.make('target'),
          handleId: HandleIdSchema.make('in'),
        }),
      })
    )

    const outputs = completed.outMessage ?? []
    expect(
      outputs.some(
        (item) => item.kind === 'change' && item.change?.kind === 'edge-add'
      )
    ).toBeTruthy()
    const entered = Effect.runSync(Deferred.make<boolean>())
    const gate = Effect.runSync(Deferred.make<boolean>())
    const finished = Effect.runSync(Deferred.make<boolean>())
    const delivered: (typeof outputs)[number][] = []

    const lane = createProgramPublication(fixture.resource, (item) =>
      Effect.gen(function* deliverConnection() {
        if (delivered.length === 0) {
          yield* Deferred.succeed(entered, true)
          yield* Deferred.await(gate)
        }

        delivered.push(item)

        if (delivered.length === outputs.length) {
          yield* Deferred.succeed(finished, true)
        }

        return AppMessage.ChangePublished()
      })
    )

    lane.enqueue(outputs)
    const fiber = Effect.runFork(Stream.runDrain(lane.stream))
    await Effect.runPromise(Deferred.await(entered))
    fixture.accept({
      ...completed.model,
      graph: { ...completed.model.graph, nodesConnectable: false },
    })
    await Effect.runPromise(Deferred.succeed(gate, true))
    await Effect.runPromise(Deferred.await(finished))
    expect(delivered).toStrictEqual(outputs)
    expect(
      delivered.some(
        (item) => item.kind === 'change' && item.change?.kind === 'edge-add'
      )
    ).toBeTruthy()
    await Effect.runPromise(Fiber.interrupt(fiber))
    await fixture.dispose()
  })
})
