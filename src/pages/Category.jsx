import { useEffect, useState, useRef } from 'react'
import { useParams } from 'react-router-dom'
import {
  collection,
  getDocs,
  query,
  where,
  orderBy,
  limit,
  startAfter,
} from 'firebase/firestore'
import { db } from '../firebase.config'
import { toast } from 'react-toastify'
import Spinner from '../components/Spinner'
import ListingItem from '../components/ListingItem'

const PAGE_SIZE = 10

function Category() {
  const [listings, setListings] = useState(null)
  const [loading, setLoading] = useState(true)
  const [hasMore, setHasMore] = useState(true)
  const lastFetchedRef = useRef(null)

  const params = useParams()

  const fetchListingsBatch = async (startDoc, targetCount, categoryName) => {
    const allListings = []
    let lastDoc = startDoc
    let currentHasMore = true

    while (allListings.length < targetCount && currentHasMore) {
      const listingsRef = collection(db, 'listings')

      let q
      if (lastDoc) {
        q = query(
          listingsRef,
          where('type', '==', categoryName),
          orderBy('timestamp', 'desc'),
          startAfter(lastDoc),
          limit(PAGE_SIZE)
        )
      } else {
        q = query(
          listingsRef,
          where('type', '==', categoryName),
          orderBy('timestamp', 'desc'),
          limit(PAGE_SIZE)
        )
      }

      const querySnap = await getDocs(q)

      if (querySnap.empty) {
        currentHasMore = false
        break
      }

      const batchListings = []
      querySnap.forEach((doc) => {
        const listingData = doc.data()
        if (listingData.isActive !== false) {
          batchListings.push({
            id: doc.id,
            data: listingData,
            docRef: doc,
          })
        }
      })

      allListings.push(...batchListings)

      const lastVisible = querySnap.docs[querySnap.docs.length - 1]
      lastDoc = lastVisible

      if (querySnap.docs.length < PAGE_SIZE) {
        currentHasMore = false
      }
    }

    return {
      listings: allListings,
      lastDoc,
      hasMore: currentHasMore,
    }
  }

  useEffect(() => {
    const fetchListings = async () => {
      try {
        const result = await fetchListingsBatch(
          null,
          PAGE_SIZE,
          params.categoryName
        )

        setListings(result.listings.map((l) => ({ id: l.id, data: l.data })))
        lastFetchedRef.current = result.lastDoc
        setHasMore(result.hasMore)
        setLoading(false)
      } catch (error) {
        toast.error('Could not fetch listings')
        setLoading(false)
      }
    }

    setListings(null)
    setLoading(true)
    lastFetchedRef.current = null
    setHasMore(true)
    fetchListings()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.categoryName])

  const onFetchMoreListings = async () => {
    try {
      const result = await fetchListingsBatch(
        lastFetchedRef.current,
        PAGE_SIZE,
        params.categoryName
      )

      if (result.listings.length > 0) {
        setListings((prevState) => [
          ...prevState,
          ...result.listings.map((l) => ({ id: l.id, data: l.data })),
        ])
        lastFetchedRef.current = result.lastDoc
        setHasMore(result.hasMore)
      } else {
        setHasMore(false)
      }

      setLoading(false)
    } catch (error) {
      toast.error('Could not fetch listings')
    }
  }

  return (
    <div className='category'>
      <header>
        <p className='pageHeader'>
          {params.categoryName === 'rent'
            ? 'Places for rent'
            : 'Places for sale'}
        </p>
      </header>

      {loading ? (
        <Spinner />
      ) : listings && listings.length > 0 ? (
        <>
          <main>
            <ul className='categoryListings'>
              {listings.map((listing) => (
                <ListingItem
                  listing={listing.data}
                  id={listing.id}
                  key={listing.id}
                />
              ))}
            </ul>
          </main>

          <br />
          <br />
          {hasMore && (
            <p className='loadMore' onClick={onFetchMoreListings}>
              Load More
            </p>
          )}
        </>
      ) : (
        <p>No listings for {params.categoryName}</p>
      )}
    </div>
  )
}

export default Category
