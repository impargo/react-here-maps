import H from '@here/maps-api-for-javascript'
import { render } from '@testing-library/react'
import * as React from 'react'

import { HEREMapContext, HEREMapContextType } from '../src/context'
import Marker from '../src/Marker'
import { Icons } from '../src/utils/get-marker-icon'

const renderWithMapContext = (
  ui: React.ReactElement,
  {
    removeFromMarkerGroup = jest.fn(),
    addToMarkerGroup = jest.fn(),
  }: Partial<Pick<HEREMapContextType, 'addToMarkerGroup' | 'removeFromMarkerGroup'>> = {},
) => {
  const map = {} as unknown as H.Map
  return render(
    ui,
    {
      wrapper: ({ children }) => (
        <HEREMapContext.Provider value={{ map, removeFromMarkerGroup, addToMarkerGroup }}>
          <div id="page-container">
            {children}
          </div>
        </HEREMapContext.Provider>
      ),
    },
  )
}

describe('<HEREMap />', () => {
  describe('<Marker />', () => {
    describe('DOM Marker', () => {
      const center = { lat: 0, lng: 0 }

      it('should render and attach to map instance', async () => {
        const addToMarkerGroup = jest.fn()

        renderWithMapContext(
            <Marker {...center}>
              <div data-testid="circle-marker" />
            </Marker>, {
              addToMarkerGroup,
            },
        )

        expect(addToMarkerGroup).toHaveBeenCalled()
      })

      it('should create a DomMarker instance', async () => {
        const addToMarkerGroup = jest.fn()

        renderWithMapContext(
          <Marker {...center}>
            <div data-testid="circle-marker" />
          </Marker>, {
            addToMarkerGroup,
          },
        )

        expect(addToMarkerGroup.mock.calls[0][0]).toBeInstanceOf(H.map.DomMarker)
      })

      it('should update marker position when props change', async () => {
        const spy = jest.spyOn(H.map.DomMarker.prototype, 'setGeometry')

        const { rerender } = renderWithMapContext(
          <Marker {...center}>
            <div data-testid="circle-marker" />
          </Marker>,
        )

        spy.mockReset()

        rerender(
          <Marker lat={1} lng={0}>
            <div data-testid="circle-marker" />
          </Marker>,
        )

        expect(spy).toHaveBeenCalled()
      })
    })

    describe('Marker w/ Bitmap Provided', () => {
      beforeEach(() => {
        Icons.clear()
      })

      it('should create icon with bitmap', () => {
        const addToMarkerGroup = jest.fn()

        const bitmap = 'test-bitmap.png'

        renderWithMapContext(
          <Marker lat={0} lng={0} bitmap={bitmap} />,
          {
            addToMarkerGroup,
          },
        )

        expect(addToMarkerGroup).toHaveBeenCalled()
        expect(addToMarkerGroup.mock.calls[0][0]).toBeInstanceOf(H.map.Marker)
      })

      it('should defer setIcon until a LOADING icon becomes READY', () => {
        const addToMarkerGroup = jest.fn()
        const readyCanvas = document.createElement('canvas')
        const initialIcon = new H.map.Icon(readyCanvas)
        const loadingIcon = new H.map.Icon('loading-bitmap.png')
        Icons.set('initial.png', initialIcon)
        Icons.set('loading.png', loadingIcon)

        const { rerender } = renderWithMapContext(
          <Marker lat={0} lng={0} bitmap="initial.png" />,
          { addToMarkerGroup },
        )

        const markerInstance: H.map.Marker = addToMarkerGroup.mock.calls[0][0]
        const setIconSpy = jest.spyOn(markerInstance, 'setIcon')

        rerender(<Marker lat={0} lng={0} bitmap="loading.png" />)
        expect(loadingIcon.getState()).toBe(H.map.Icon.State.LOADING)
        expect(setIconSpy).not.toHaveBeenCalled()

        jest.spyOn(loadingIcon, 'getState').mockReturnValue(H.map.Icon.State.READY)
        loadingIcon.dispatchEvent('statechange')

        expect(setIconSpy).toHaveBeenCalledTimes(1)
        expect(setIconSpy).toHaveBeenCalledWith(loadingIcon)
      })

      it('should cancel pending icon swap on unmount before LOADING icon becomes READY', () => {
        const addToMarkerGroup = jest.fn()
        const readyCanvas = document.createElement('canvas')
        const initialIcon = new H.map.Icon(readyCanvas)
        const loadingIcon = new H.map.Icon('loading-unmount.png')
        Icons.set('initial-unmount.png', initialIcon)
        Icons.set('loading-unmount.png', loadingIcon)

        const { rerender, unmount } = renderWithMapContext(
          <Marker lat={0} lng={0} bitmap="initial-unmount.png" />,
          { addToMarkerGroup },
        )

        const markerInstance: H.map.Marker = addToMarkerGroup.mock.calls[0][0]
        const setIconSpy = jest.spyOn(markerInstance, 'setIcon')

        rerender(<Marker lat={0} lng={0} bitmap="loading-unmount.png" />)
        unmount()

        jest.spyOn(loadingIcon, 'getState').mockReturnValue(H.map.Icon.State.READY)
        loadingIcon.dispatchEvent('statechange')

        expect(setIconSpy).not.toHaveBeenCalled()
      })

      it('should immediately call setIcon when the next icon is already READY', () => {
        const addToMarkerGroup = jest.fn()
        const firstIcon = new H.map.Icon(document.createElement('canvas'))
        const secondIcon = new H.map.Icon(document.createElement('canvas'))
        Icons.set('first.png', firstIcon)
        Icons.set('second.png', secondIcon)

        const { rerender } = renderWithMapContext(
          <Marker lat={0} lng={0} bitmap="first.png" />,
          { addToMarkerGroup },
        )

        const markerInstance: H.map.Marker = addToMarkerGroup.mock.calls[0][0]
        const setIconSpy = jest.spyOn(markerInstance, 'setIcon')

        rerender(<Marker lat={0} lng={0} bitmap="second.png" />)

        expect(setIconSpy).toHaveBeenCalledTimes(1)
        expect(setIconSpy).toHaveBeenCalledWith(secondIcon)
      })
    })

    describe('Default Marker', () => {
      it('should not create icon or domIcon', () => {
        const addToMarkerGroup = jest.fn()

        renderWithMapContext(
          <Marker lat={0} lng={0} />,
          {
            addToMarkerGroup,
          },
        )

        expect(addToMarkerGroup).toHaveBeenCalled()
        expect(addToMarkerGroup.mock.calls[0][0]).not.toBeInstanceOf(H.map.DomMarker)
      })
    })

    describe('Unmount', () => {
      it('should remove itself from the map on unmount', () => {
        const removeFromMarkerGroup = jest.fn()

        const { unmount } = renderWithMapContext(
          <Marker lat={0} lng={0} />,
          {
            removeFromMarkerGroup,
          },
        )

        unmount()
        expect(removeFromMarkerGroup).toHaveBeenCalled()
      })
    })
  })
})
